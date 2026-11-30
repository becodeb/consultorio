# Feature: Consultorio for any professional

Locator: `odd/tasks/consultorio-pro.md` (Engram mirror: `odd/consultorio-pro/tasks`, project `consultorio`)

## Objective

Make Consultorio look professional and be useful for any independent professional who
sees people on a schedule (psicopedagogas, psychologists, speech therapists, occupational
therapists, private tutors), so the owners can share it with colleagues. The AI assistant
stays free and available to everyone for now. Also add a discreet "suggest an improvement"
channel whose entries the owner can read and act on later.

## Problem

The app was built for one psicopedagoga: the AI prompt hardcodes her profession, the login
is a bare form, settings live at the bottom of Pacientes, there is no place for patient
contact data or session notes, no way to send a reminder or a monthly statement, and no
feedback channel.

## Scope (authorized by the user on 2026-11-30)

"Mejorala como te parezca … sin complejizarla … implementá las mejoras y deployá", plus
"un botón en algún lado, quizá en la configuración, para que puedan sugerir cambios".

## Constraints

- Keep every existing behavior and data intact (data v3 blob; new fields are optional, no
  migration needed beyond defaults). The original user must not lose anything.
- No build step, no npm deps on the server. UI copy in Spanish (es-AR, voseo, as the app
  already uses); code and comments in English.
- Few new options: every addition must be optional and out of the way.
- Privacy: session notes and contact data are never sent to the AI.
- TDD: off (source: project has no TDD config). Checks: `node --check` + e2e suite
  `NODE_PATH=/tmp/pw/node_modules node tools/e2e.mjs` (system Chromium).
- RDD: off (global, user decision 2026-09-23).
- Delivery: feature branch `feat/consultorio-pro`, work-unit commits, merged to `main`
  and deployed by Coolify API (repo has no PR flow; earlier phases went straight to main).
  Strategy: `single-pr`-equivalent (one branch merged once) — the user asked to ship it.

## Tasks

- [x] T1 Settings sheet ("Ajustes", gear button): name, profession, session length,
      backups, account/logout, "Sugerir una mejora". Moves those out of Pacientes.
      First-run welcome asks name + profession (skippable). AI prompt uses the
      profession instead of the hardcoded "psicopedagoga". Professional login screen
      (tagline, short value list, show-password).
- [x] T2 Feedback channel: `POST /api/feedback` (logged-in, rate-limited, text ≤ 2000
      chars + current view), sqlite table `feedback`; admin `GET /api/admin/feedback` and
      `PATCH /api/admin/feedback/:id` behind `ADMIN_TOKEN` bearer; local script
      `consultorio-mejoras` to list and mark them.
- [x] T3 Patient file: optional contact (responsable, phone) and general notes in the
      editor; WhatsApp reminder button for the next session; per-session notes on marked
      sessions, listed in the patient file. Search box in Pacientes when > 6 patients.
- [x] T4 Monthly statement per patient (share by WhatsApp / copy) from the accounts sheet,
      and month CSV export from Cuentas.
- [x] T5 Tests for the new flows, screenshots, merge, deploy, verify in production.

## Progress

- T1+T2 done (route: delegated direct, writer trigger: 6 files). Settings sheet with gear
  top-right on every view; welcome sheet on fresh accounts only; profession in voice
  context and neutral prompt; login with tagline, benefits on signup, show-password,
  privacy page `privacidad.html`. Feedback: `POST /api/feedback`, admin endpoints behind
  `ADMIN_TOKEN` (404 when missing/wrong). `ADMIN_TOKEN` declared in docker-compose and set
  on the Coolify app; local reader `~/.local/bin/consultorio-mejoras` (token in
  `~/.credentials/consultorio-admin.env`).
  Checks: e2e 22/22 PASS (incl. settings, welcome, profession/no-name, prompt). Screens
  reviewed by hand (login, signup, welcome, empty Hoy, settings).
  Note: the Pi rebooted at 21:47 mid-task; a first writer's partial work survived in the
  tree and the second writer completed it.
- T3+T4 done (route: delegated direct, writer trigger: 4 files). Contact + notes in a
  collapsed editor section; WhatsApp reminder in the accounts sheet and in the reschedule
  sheet (no new Hoy button); per-session notes ("Nota" on present rows, `#note-sheet`,
  Deshacer confirms when a note exists); "Sesiones y notas" log in the accounts sheet;
  "Resumen del mes" (WhatsApp/copy); "Exportar mes (CSV)" without clinical notes; search
  above 6 patients. Parent fixes: `+54 11 …` now gets the mobile 9; textarea font; phone
  no-wrap. Checks: e2e 27/27 PASS; screens reviewed light + dark.
- T5 done: merged fast-forward to main (5d4411f), pushed, deployed via Coolify API
  (deployment mpfqrzsumr01yy7puar2t2vp finished). Production checks 2026-11-30 22:20 UTC:
  /api/health 200, new login/settings/note markup served, /privacidad.html 200,
  /api/admin/feedback without token 404, `consultorio-mejoras all` authenticates (empty).
  Not verified in production: a real signup and a real feedback post (no test accounts
  in prod, same policy as before).

## Next step

Owners share the link; read suggestions with `consultorio-mejoras`, mark them with
`consultorio-mejoras set <id> done`. Paid AI tier stays for later.

## Follow-up (authorized 2026-11-30: "usá Resend … andá haciendo los pendientes")

- [x] T6 Password reset by email (Resend, sender `no-reply@becode.com.ar`, link
      `${APP_URL}/#reset=<token>`, 1 h, single use, logs out other sessions) and
      self-service account deletion in Ajustes (password required; feedback anonymized).
      Route: delegated direct (8 files). Parent fixes: delete panel buttons overflow.
      Startup migration drops NOT NULL on feedback.user_id/email; tested on a DB created
      by the previous server (row kept). Checks: e2e 30/30 PASS. Commit 35f845c, deployed
      (zkoy7syfjqdfya1hn936gtz7). Production smoke with a throwaway account
      (delivered@resend.dev): signup 200, feedback 200, forgot 200 (known and unknown
      email), delete wrong password 403, delete 200, login afterwards 401, feedback row
      anonymized then marked dismissed. Coolify envs: RESEND_API_KEY, APP_URL.
