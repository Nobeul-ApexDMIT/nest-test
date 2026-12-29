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
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`                      | Read by the AWS client itself; not in the schema                                                  |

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

Inject `FileStorage` (`src/storage/`), never a driver. `StorageModule` picks `LocalFileStorage` or `S3FileStorage` from `STORAGE_DRIVER`.

- Save only the key in the database (`users.avatar_key`) and build the URL with `storage.url(key)`, so files can move between drivers without changing rows.
- Use a new random key for every upload: files are cached for a year.
- **Files are public** to anyone with the URL. Private files need something else, such as signed URLs.
- Order matters: store the new file, update the row, then remove the old file with `deleteQuietly()`.
- Never store an uploaded image as it came. `toAvatarImage()` redraws JPEG, PNG and WebP as a 512x512 WebP, which rejects fakes and drops hidden data such as GPS coordinates.
- With S3, the bucket or a CDN in front of it must allow public reads. The driver is tested against a stand-in server, not against AWS.
- `@nestjs/storage` is the first-party package for this and has not been evaluated. Consider it before extending `src/storage/`.
