# BestOne Developer Tools

Nuxt/Vue frontend and Laravel 12 API for the BestOne browser-based developer utilities.

## Requirements

- Node.js 20.19+ (or a current Nuxt-supported Node 22 release) and npm
- PHP 8.2+, Composer 2, and the `pdo_mysql`, `openssl`, `mbstring`, `tokenizer`, `xml`, `ctype`, `fileinfo`, and `curl` PHP extensions
- MySQL 8.0+

The PHP 7.4 runtime bundled with older XAMPP installs is not supported by Laravel 12. Upgrade PHP before running the API locally; do not lower the Laravel version to bypass the runtime check.

## Frontend

From the project root:

```powershell
npm install
npm run dev
```

The Nuxt development server runs on `http://localhost:3000`. API requests to `/api/v1` are proxied to Laravel at `http://127.0.0.1:8000/api/v1`. Override the API origin (without the `/api/v1` path) with `NUXT_API_PROXY` if needed.

To run frontend unit tests and create the static site:

```powershell
npm test
npm run generate
```

Deploy the contents of `.output/public` as the public website document root. The home page, tool catalog, ten individual tool pages, policies, and supporting pages are configured for prerendering. `public/sitemap.xml`, `public/robots.txt`, and the site icon are copied into the generated site.

## Laravel API

Create a MySQL database, then from `backend`:

```powershell
composer install
Copy-Item .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan admin:create
php artisan serve --host 127.0.0.1 --port 8000
```

Set the database connection values in `backend/.env` before migrating. The interactive `admin:create` command creates a non-default administrator account; no credentials are seeded into source control.

The API is versioned under `/api/v1`. Public endpoints provide active tool metadata, categories, allowed public settings, and privacy-aware usage events. The admin endpoints use Laravel Sanctum bearer tokens and an administrator role check. Use HTTPS in staging and production.

## Production routing

Set `NUXT_PUBLIC_API_BASE` at build time to either:

- `/api/v1` when the host routes that path to `backend/public`, or
- `https://api-tools.bestonetechnologies.com/api/v1` when the API uses a separate subdomain.

For a separate API subdomain, set `APP_URL`, `FRONTEND_URL`, and `CORS_ALLOWED_ORIGINS` in the Laravel environment. Point the API subdomain document root at `backend/public`; never expose the backend project root, `.env`, or `vendor` files from the web root. If the API URL changes, update the frontend Content Security Policy in `public/.htaccess` to allow that API origin. Confirm Hostinger PHP, Composer/SSH, MySQL, SSL, cron, and routing support before production deployment.

Run Laravel's scheduler once per minute using the hosting cron facility:

```text
php /path/to/backend/artisan schedule:run
```

The scheduled privacy-retention task removes usage events older than 365 days. The admin area is excluded from indexing and is not included in the public sitemap.

## Privacy and processing

All ten utility operations run in the visitor's browser. The SQL formatter never executes a query; XML parsing does not resolve external resources; JWT decoding does not verify signatures. Analytics requests include only the tool slug, event type, device category, and an opaque session identifier. Inputs and outputs are never sent to the API.

## Tests

Frontend:

```powershell
npm test
```

Backend (configure the test database using `phpunit.xml`):

```powershell
cd backend
composer test
```
