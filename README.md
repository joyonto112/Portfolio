# Joyonto Sarkar · Portfolio

The public website works without registration, JavaScript, analytics, external fonts or visitor cookies. It has no contact form, visitor database or application access logs. Email opens the visitor’s mail app. Sending email shares the sender’s address with the recipient. GitHub and LinkedIn have their own privacy practices. A hosting provider or reverse proxy can still see network requests. Disable unnecessary access logs and analytics there too.

## Run locally

Install Node.js 24.8 or newer. Open a terminal in the repository and run

```sh
npm ci
npm run setup
npm start
```

Choose your own admin email and a unique password of 15–256 characters at the hidden terminal prompt. No default account exists. Skip setup for read-only mode.

- Open [the website](http://localhost:3000/) or [the editor](http://localhost:3000/admin) using localhost.
- Edit your bio, skills and up to 30 projects. Save and publish replaces the entire public draft immediately. Only include information you want everyone to see. Refresh any already-open portfolio tabs.
- Run `npm test` for isolated SQLite tests covering public browsing, login, unauthorized edits, cross-origin requests, escaped content, logout and expiration.

## Hosting

For a static site, upload only `index.html`, `Portfolio.html`, `assets/site.css` and `assets/profile.webp` with their paths intact. Opening Portfolio.html directly works too. Static hosting shows the original HTML. Dashboard edits require a running Node server and do not change the GitHub files.

For a live editor, run one Node process behind an HTTPS reverse proxy on the same host. Set ORIGIN to the exact external HTTPS origin without a trailing slash and PORT to the local port (default 3000). Forward requests to 127.0.0.1 on that port. Preserve Origin and Cookie headers. Never serve the repository root as a file directory. Use persistent storage for .admin.json and the database.

SQLite is the default. To use MySQL, create an empty utf8mb4 database, grant a dedicated account CREATE, SELECT, INSERT and UPDATE on that database and set MYSQL_URL in the host's secret manager before starting. Use a local database or secure private connection. The format is `mysql://USER:PASSWORD@localhost:3306/portfolio`. URL-encode credentials. The app initializes the portfolio table once from Portfolio.html. Switching databases does not migrate edits. Back up the active database.

## Authentication and data

- setup.js stores only the admin email, random salt and Argon2id password hash in .admin.json. Keep that file private. To reset, stop the server, move it outside the project, run setup again and restart.
- POST /api/login verifies the password and creates a random one-hour server-side session. A new login replaces the previous session. The HttpOnly SameSite=Strict cookie uses Secure and the __Host- prefix under HTTPS. Only local development uses HTTP. Login attempts are limited to five per minute globally, without recording IP addresses.
- GET /api/portfolio reads public content. GET /api/me and PUT /api/portfolio require the editor session. Writes also require same-origin JSON. POST /api/logout clears the cookie and invalidates the session. Restarting the process signs out the editor.
- The server exposes no public signup, messaging or visitor tracking endpoints.
