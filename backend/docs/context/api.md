# API and request handling

Base path: `/api/v1`. Set in `src/app.setup.ts`, which `main.ts` and the e2e tests both call. Never write `api` or `v1` in a controller; give a route another version with `@Version('2')`.

## Endpoints

| Route                          | Who                            | Notes                                                             |
| ------------------------------ | ------------------------------ | ----------------------------------------------------------------- |
| `GET /`                        | Public                         | Starter sample                                                    |
| `POST /auth/login`             | Public                         | 5/min per IP. Returns `{ accessToken, expiresIn }`                |
| `GET /auth/me`                 | Signed in                      | The user plus `permissions: string[]`                             |
| `POST /users`                  | Public                         | Sign-up. 5/min per IP. The new user has no role                   |
| `GET /users?limit&cursor`      | `users.read`                   | `{ items, nextCursor }`; `limit` 1-100, default 20                |
| `GET /users/:id`               | Own account, or `users.read`   |                                                                   |
| `PATCH /users/:id`             | Own account, or `users.update` | `name` and/or `email`                                             |
| `DELETE /users/:id`            | Own account, or `users.delete` | 204                                                               |
| `PUT /users/me/avatar`         | Signed in                      | 202: a job stores it. Multipart field `file`. 10/min per user     |
| `DELETE /users/me/avatar`      | Signed in                      | 200 with the user                                                 |
| `PUT /users/:id/role`          | `roles.assign`                 | `{ roleId: number \| null }`; never your own                      |
| `GET /roles`, `GET /roles/:id` | `roles.read`                   |                                                                   |
| `GET /roles/permissions`       | `roles.read`                   | Grouped: `[{ module, permissions: [{ id, name, description }] }]` |
| `POST /roles`                  | `roles.manage`                 | `{ name, permissions: string[] }`, permission names               |
| `PATCH /roles/:id`             | `roles.manage`                 | `permissions` replaces the whole set                              |
| `DELETE /roles/:id`            | `roles.manage`                 | 204; 409 while users have the role                                |

There is no endpoint for changing a password, resetting it, refreshing a token or logging out.

## Response shapes

- Success: `{ statusCode, data }`, added by `ResponseInterceptor`. Return plain data from handlers. A handler that returns nothing (204) sends an empty body. Exclude any future SSE or file-streaming route in the interceptor.
- Error: Nest's own `{ statusCode, message, error }`. `message` is an array for validation errors. A 401 for missing credentials has `errorCode` instead of `error`, and permission 403s have no `error`.
- Each resource has one mapper (`toUserResponse`, `toRoleResponse`) that names every public field. Use `UsersService.toResponse()` for users, since it also adds the picture. Never return an entity.
- A user has `avatarUrl`, the picture to show now, and `avatarStatus`, the state of the latest upload: `processing`, `ready`, `failed`, or null without one. After an upload the old picture stays in `avatarUrl` until the new one is ready, so a client polls `GET /auth/me` until the status is no longer `processing`.

## What happens to a request

1. Files under `/uploads` are served first, without any guard (local storage only).
2. Authentication guard: 401 without a valid token, unless `@Public()`.
3. Rate limit guard: 429. Counts per route, by user id, or by IP on public routes. Default 100/min.
4. Authorization guard: 403 unless the route's access rule passes.
5. Interceptors, including the multipart parser, then validation pipes: 400, or 413 for a file that is too large.
6. Handler.

The guards run in the import order of `AppModule`: `AuthModule`, `RateLimitModule`, `AuthorizationModule`. Don't reorder them. Because authentication runs first, requests refused with 401 by the guard are not rate limited.

Counters are in memory: they reset on restart and are not shared between instances. Behind a proxy, set Express's `trust proxy`, or all visitors count as one IP. It isn't set today.

## Validation

- Zod schemas in `<feature>.schemas.ts`, passed as `@Body({ schema })`, `@Query({ schema })` or `@Param('id', { schema: idParamSchema })`. A parameter without a `schema` is not validated.
- Use `z.strictObject()`, so unknown fields are a 400. An update schema is `.partial()` plus a check that something was sent.
- Ids: `idSchema` in JSON bodies, `idParamSchema` in paths and queries (`src/common/id.schema.ts`). Both stop at 2147483647, the largest PostgreSQL integer.
- Uploaded files: `@UploadedFile(PictureFilePipe)` requires a JPEG (`.jpg` is the same format), PNG or WebP, judged by content and not by name. Anything else, such as GIF, AVIF, TIFF, SVG or HEIC, is a 400. The list is `ALLOWED_PICTURES` in `src/files/avatar-image.ts`; the 5 MB limit is on the route's `FileInterceptor`.
- Free text needs a check for control characters: PostgreSQL rejects the null character with an error that becomes a 500.
- Import inferred types with `type`. In a decorated method the build fails without it. Import injected classes without `type`, or injection fails at startup.
