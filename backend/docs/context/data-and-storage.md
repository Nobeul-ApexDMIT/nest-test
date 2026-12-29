# Configuration, database and files

## Configuration

`src/config/env.schema.ts` validates `.env` at startup, and the app won't start with a bad value. Read settings with `ConfigService<Env, true>` and `config.get('KEY', { infer: true })`, not `process.env`. For a new setting, update the schema, `.env.example` and, if tests need it, `vitest.config.e2e.ts`.

| Setting                                                           | Meaning                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `APP_ENV`                                                         | `local`, `development` or `production`. Production when missing. Only blocks `npm run seed` today |
| `APP_URL`                                                         | This server's public address, used in the URLs of local files                                     |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` | PostgreSQL                                                                                        |
| `JWT_SECRET`                                                      | At least 32 characters. Changing it signs everyone out                                            |
| `STORAGE_DRIVER`                                                  | `local` or `s3`, independent of `APP_ENV`                                                         |
| `STORAGE_LOCAL_DIR`                                               | Folder for the local driver                                                                       |
| `S3_BUCKET`, `S3_REGION`, `S3_PUBLIC_URL`                         | Required for `s3`                                                                                 |
| `S3_ENDPOINT`                                                     | Only for S3-compatible services                                                                   |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`                      | Required for `s3`. Read by `S3Disk` itself; not in the schema                                     |

`PORT` (default 3000) is read directly in `main.ts`.

## Database

PostgreSQL through TypeORM, with `synchronize: false`.

- **Migrations are written by hand** in `src/database/migrations/`, listed in `database.module.ts`, and run when the app starts. An unlisted migration does nothing. Never edit one that has run anywhere that matters; add another.
- An e2e test compares entities with the migrated database, so an entity change without its migration fails. Name constraints explicitly in new entities, as `Role` does, so the two are easy to match.
- Queries belong in `<feature>.repository.ts`. Don't load an entity and `save()` it to update it: that re-inserts a row deleted meanwhile. Use `update()` or `delete()` and check that a row was affected.
- Don't look something up to see if it is unique. Write, and turn the database's refusal into an HTTP error with `onViolation()` (`src/database/constraint-errors.ts`).
- Lists page by cursor: `id > cursor`, fetching one extra row.

## Seeders

`src/database/seeds/`. `npm run seed` runs permissions, then staff (`support` role, admin and support users), then 25 users. Seeded passwords are `Password123`, so it refuses to run in production. Seeders must be safe to repeat and never raise the role of an existing account. Register new ones in `seed.module.ts` and call them in `seed.ts`.

## Files

Every uploaded file is a row in `files` (`src/files/`), whatever it belongs to. No other table has file columns.

| Column                   | Meaning                                                                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `owner_type`, `owner_id` | What it belongs to, such as `user` 5                                                                                                    |
| `purpose`                | What it is for, such as `avatar`                                                                                                        |
| `key`                    | Its place in storage. Build the link with `StorageDisk.url(key)`; it isn't saved, so changing the domain or driver needs no row changes |
| `original_name`          | The uploader's file name. Anyone can choose it, so only display it                                                                      |
| `mime_type`, `size`      | Of the stored file; null until it is ready                                                                                              |
| `status`                 | `processing`, `ready` or `failed`                                                                                                       |

To give another entity files:

1. Add a `FileRule` to `src/files/file-rules.ts`: owner type, purpose, whether a new file replaces the old one (`single`), and how to prepare it.
2. In the entity's repository, lock its row and call `files.add(manager, RULE, id, upload)` in the same transaction, then `files.startJobs()`. `UsersRepository.addAvatar()` is the example. Validate the file on the route, as `@UploadedFile(PictureFilePipe)` does.
3. Call `files.removeAll()` in the transaction that deletes the entity. The database can't do it: a polymorphic link has no foreign key.
4. Read them with `files.findFor(RULE, ids)`, one query for a whole list.

An upload goes through these steps:

1. The request checks the type and size, saves the row (`processing`), the bytes (`file_uploads`) and a `file.uploaded` job in one transaction, and answers 202.
2. `FilesProcessor` prepares the file, stores it, marks the row `ready` and deletes the bytes. With `single`, the previous file goes only now.
3. Files are always deleted from storage by a `file.removed` job, never in a request.

- **Files are public** to anyone with the URL. Private files need a second disk with signed URLs.
- Keys are random and never reused: files are cached for a year.
- Never store an uploaded image as it came. `toAvatarImage()` redraws it as a 512x512 WebP, which rejects fakes and drops hidden data such as GPS coordinates.
- `StorageModule` makes a `LocalDisk` or an `S3Disk` from `STORAGE_DRIVER`. Inject `StorageDisk`. With S3, the bucket or a CDN in front of it must allow public reads. It is tested against a stand-in server, not against AWS.

## Background jobs

`src/jobs/` sets up `@nestjs/outbox`: jobs are rows in the `nest_outbox` schema, so there is no Redis and a restart loses nothing. The package creates its own tables at startup, not through our migrations.

- Add a job with `Outbox.add(manager, { topic, payload })` inside a transaction, and handle it with `@OnOutboxMessage()`. Pass `signal` on to slow calls: a job is cut off after 30 seconds.
- **A job can run twice**, so make every handler safe to repeat.
- A job that throws is retried 20 times over about half an hour or more, then moved to `nest_outbox.dead_letters`, and its file is marked `failed`. `OutboxDeadLetters.requeue()` runs it again. Nothing in the API does that yet.
- Don't throw for a problem that a retry can't fix, such as a damaged picture: record it and return.
- Jobs run inside the API process, two at a time. The seed and `make-admin` commands start the whole app, so they may pick up waiting jobs too.
