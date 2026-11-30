# Consultorio

Static page (`index.html` + `styles.css` + `app.js`, no build step) plus a zero-dependency
Node server (`server.mjs`, `node:sqlite` for storage) that serves the files, an
email+password account per psicopedagoga, and proxies `POST /api/voice` to
[ai-router](https://github.com/ezemastro/ai-router) (`ezemastro/ai-router`), an
in-house latency-aware proxy that fans a chat request out over several free LLM
providers and fails over between them.

## Run locally

```sh
DATA_DIR=./data node server.mjs
```

Then open `http://localhost:8811` (or `http://127.0.0.1:...`; the microphone needs a
secure context — see below). No build step, no `npm install`.

Env vars:

- `PORT` — default `8811`.
- `HOST` — default `0.0.0.0`.
- `DATA_DIR` — where `consultorio.db` (SQLite, WAL mode) lives. Default `./data`,
  gitignored. Must be writable.
- `INSECURE_COOKIES` — set to `1` to allow the session cookie over plain HTTP (a relaxed
  `consultorio` cookie instead of `__Host-consultorio`, which requires `Secure`). **Local
  dev / e2e only** — in production, behind Coolify/Traefik terminating TLS, leave unset so
  the `__Host-` cookie is used. The server only relaxes it when the request itself isn't
  HTTPS (checked via `x-forwarded-proto`), so setting this in production is a no-op behind
  a TLS-terminating proxy but still don't do it.
- `ADMIN_TOKEN` — optional, at least 24 characters. Enables the owner-only feedback
  endpoints (`GET /api/admin/feedback?status=new|all`, `PATCH /api/admin/feedback/:id`
  with `{"status":"new|in_progress|done|dismissed"}`), authenticated with
  `Authorization: Bearer <ADMIN_TOKEN>`. Unset or shorter, they answer 404. Users send
  suggestions from Ajustes via `POST /api/feedback` (logged in, 10 per hour).
- `RESEND_API_KEY` — optional. Enables password-reset mail through the Resend HTTP API.
  Unset (or empty), `POST /api/password/forgot` still answers 200 but logs `mail disabled`
  and sends nothing. `MAIL_FROM` (default `Consultorio <no-reply@becode.com.ar>`) must be a
  sender verified in Resend; `APP_URL` (default `https://consultorio.becode.com.ar`) is the
  base of the reset link and is never derived from request headers. Empty values count as
  unset. `MAIL_OUTBOX_FILE` is a test-only hook (the e2e suite sets it): outgoing mails are
  appended to that file as JSON lines. Never set it in production.
- `RESET_RATE_LIMIT` — optional, reset requests per hour per IP and per email (default 5).
- `AI_ROUTER_URL` — base URL of the router. Default `https://ai-router.becode.com.ar`.
- `AI_ROUTER_MODEL` — optional. Pins a specific model (e.g. `deepseek-chat`) instead of
  the default free-provider cascade (fastest healthy provider first, with failover).
- `AI_ROUTER_TOKEN` — optional bearer token, only sent when set. Required for a pinned
  paid model (currently only `deepseek-chat`); free models need no token at all.

The voice assistant always works as long as `AI_ROUTER_URL` is reachable — the free
cascade needs no key. Patients are children: the context sent to the model identifies
each one by id + first name + surname initial ("Martina L."), never a full name; the
reply is mapped back to full names before she sees it.

## Password reset and account deletion

- `POST /api/password/forgot {email}` — always `200 {ok:true}`, whether or not the account
  exists. If it does, a single-use token (stored hashed, valid 1 hour, older ones retired)
  is mailed as `APP_URL/#reset=<token>`. Rate limited per IP and per email.
- `POST /api/password/reset {token, password}` — password of 8+ characters; consumes the
  token, replaces the password, logs out every other session and logs this one in. An
  unknown, used or expired token answers 400.
- `DELETE /api/account {password}` — logged in; checks the password, then deletes the
  user's data, sessions, reset tokens and account. Feedback rows stay with `user_id` and
  `email` set to NULL. In the app: Ajustes, last link, "Eliminar mi cuenta".

## Microphone

`window.SpeechRecognition` requires a secure context: `https://` or `http://localhost`.
On a plain LAN address (`http://192.168.x.x`) the mic is unavailable and the voice sheet
falls back to its always-available text input.

## Accounts and data

Each psicopedagoga signs up with email + password; data is stored server-side per account
(`docs` table, one JSON blob per user, optimistic-concurrency versioned) and cached in the
browser's `localStorage` (`consultorio.cache.<userId>`) for instant loads and offline use.
Saves are debounced and retried automatically when back online. On a first login with an
empty server doc, any pre-existing browser data under the legacy `consultorio.v1` key is
imported automatically. Use "Descargar copia" / "Cargar copia" in Pacientes for manual
JSON backups regardless.

## Deploy

Built as a single Docker image (`Dockerfile`, `node:24-alpine`, no npm dependencies) and
run with `docker-compose.yml` — one `app` service, a named volume (`consultorio-data`) at
`/data` so `consultorio.db` survives redeploys, no published host port and no external
network (a reverse proxy such as Coolify/Traefik owns TLS and routing; it needs
`expose: "3000"` to find the container's port).

```sh
docker compose up -d --build   # add -p 3000:3000 locally if you want it reachable directly
```

`GET /api/health` is the healthcheck endpoint (also wired into the image's own
`HEALTHCHECK`). `index.html` is served with `Cache-Control: no-cache`, and its
`styles.css`/`app.js` URLs carry a `?v=<build timestamp>` query string baked in at build
time (`Dockerfile` substitutes `__V__`) so a CDN in front of the deploy (e.g. Cloudflare,
which caches `.css`/`.js` for hours) always picks up a new build immediately instead of
serving stale assets under an unchanged URL.

In production, leave `INSECURE_COOKIES` unset: behind a TLS-terminating proxy the session
cookie is `__Host-consultorio` (`Secure`), matching how the proxy actually terminates TLS
for the browser.
