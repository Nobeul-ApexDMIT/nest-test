# Authentication, roles and permissions

## Authentication

`src/auth/`, on `@nestjs/authentication`. HS256 JWTs signed with `JWT_SECRET`, valid for 1 hour, no refresh tokens. The token holds only the user id. `JwtAuthProvider.validate()` loads the user with role and permissions from the database on every request, so role changes and deletions apply at once.

`AuthService.login()` verifies a password even when the email is unknown, so timing doesn't reveal which emails exist. Keep it that way. `passwordHash` is `select: false`; only `UsersRepository.findCredentials()` reads it.

## Every route declares who may use it

The authorization guard answers 403 on any route that declares nothing. Choose one:

- `@Public()`: no token needed.
- `@RequirePermission('users.read')`: the role must have it.
- `@Can.Anyone()`: any signed-in user. The service must then check access itself, as `UsersService` does for "your own account, or with the permission".

## The model

- Tables: `permissions`, `roles`, `role_permissions`, and a nullable `users.role_id`. A user has one role or none. No role means they manage only their own account.
- **Permissions are defined in code, in `PERMISSION_MODULES`** (`src/database/seeds/permissions.seeder.ts`), and synced to the database. There is no API for creating them. Names are `<module>.<action>`.
- **Roles are data.** People create them and choose their permissions through the API.
- **`admin` is the built-in role** (`is_system`). The migration creates it empty and the seeder gives it every permission. It has no shortcut in the code: it can do what `role_permissions` says. The API can't edit or delete it.

`npm run seed:permissions` runs `PermissionsSeeder` in one transaction: it adds and updates listed permissions, deletes unlisted ones (which removes them from every role), and gives `admin` the full list. Other roles never gain anything. It is safe in production and to repeat. **Run it on every deployment that changes the list**, or `admin` won't have the new permission.

## Adding a permission

1. Add it to `PERMISSION_MODULES`.
2. Use it: `@RequirePermission('products.create')`. A name that isn't in the list doesn't compile.
3. Run `npm run seed:permissions`.

## Rules that prevent privilege escalation

`coversRole()` and `hasPermission()` in `src/roles/permissions.ts`. Keep these when adding role or user management features:

- Nobody grants a permission, or assigns a role with one, that they don't have.
- Nobody edits, deletes or changes the role of a user, or edits a role, with more permissions than their own.
- Only admins act on admins.
- Nobody changes their own role.

`coversRole()` needs `role.permissions` loaded. Load users and roles with `findById()`; `UsersRepository.findAfter()` doesn't load permissions.

## The first admin

The API can't make one. Sign up, then `npm run make-admin -- you@example.com`. In development, `npm run seed` adds `admin@example.com` and `support@example.com`.
