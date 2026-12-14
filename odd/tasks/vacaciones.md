# Feature: patient vacations + "Dar de baja" fix

Locator: `odd/tasks/vacaciones.md` (Engram mirror `odd/vacaciones/tasks`, project `consultorio` — pending, Engram does not resolve this repo)

## Objective

Answer the user suggestions #2, #3 and #4 (read with `consultorio-mejoras`, 2026-12-06/10):
- #3/#4: register a vacation period per patient ("from X to Y they won't come"), started
  from a "Vacaciones" button next to Vino / Pagó / Nota on the Hoy row.
- #2: "Dar de baja" does not work when the editor is opened from the row's kebab →
  "Cambiar horario fijo": the patient keeps showing.

## Scope (authorized by the user on 2026-12-14: "Revisá las sugerencias")

## Constraints

Same as `odd/tasks/consultorio-pro.md`: no build, zero server deps, data is one JSON blob;
new fields optional; Spanish es-AR UI copy, English code. TDD off; checks: `node --check`
+ `NODE_PATH=/tmp/pw/node_modules node tools/e2e.mjs`. RDD off. Delivery: branch
`feat/vacaciones`, fast-forward to main, Coolify deploy by API.

## Tasks

- [x] V1 Reproduce and fix #2 (Dar de baja from the reschedule → fixed-schedule path), with
      an e2e regression test.
- [x] V2 Vacations: `patient.vacations: [{id, from, to?}]`; occurrences inside a period are
      not scheduled (Hoy/Semana/Mes/upcoming, totals, "now" card); "Vacaciones" button on
      the Hoy row opens a sheet (from = that day, to = date or "sin fecha de vuelta");
      a muted line in Hoy shows who is on vacation with "Terminar"; the patient editor
      lists periods (edit/delete); voice action `set_vacation`. e2e tests.
      User refinement 2026-12-14: only "Desde"/"Hasta" (no open-ended periods) and the
      vacation slot looks empty in the agenda (no badge).
- [x] V3 Deploy, verify in production, mark suggestions done.

## Progress
- V1+V2 done (route: delegated direct, writer trigger: 5 files). V1 root cause:
  `appointmentsOn`/`upcomingOccurrences` ignored `p.active`, so "Dar de baja" (any path)
  kept generating sessions; inactive patients now generate none from today on (history and
  Cuentas untouched). V2 as scoped. Parent fix: `.vacation-edit-actions[hidden]` (CSS
  display:flex beat the hidden attribute, so "Terminar/Borrar" showed on a new period).
  Checks: e2e 34/34 PASS; Hoy/sheet/Semana reviewed light + dark.
- V3: 4ff3de9 on main, deployed (tpwxyi6wlmav47po6uhci1xd); prod health 200 and `#vacation-sheet` served. Suggestions #2-#4 marked done. Not checked in prod with her real data.
