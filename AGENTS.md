# AGENTS.md — rules for anyone building here

Definition of Done (D-041). A task is done only when all hold, with evidence from a run in the same session:

1. `pnpm spec:lint` passes: no dangling `D-`/`REQ-` IDs, every requirement has a verification, every test cites a requirement.
2. The task's tests were seen failing before the code and passing after.
3. No test points at a production origin (D-042).
4. Any dependency outside the D-012 list has a one-line justification in `docs/PROGRESS.md`.
5. Every deviation from the plan or spec has a line in `docs/PROGRESS.md`.

Rules:
- `docs/DECISIONS.md` wins over everything. LOCKED decisions are not edited by the build agent; challenges go in `docs/HUMAN_TASKS.md` under "Decision challenges".
- The build agent never holds production credentials and never fakes a human or device step (D-042).
- No hardcoded city names in code (D-003); geography comes from `regions.json`.
- The app ships empty; evaluation data lives under `fixtures/` (D-052).
- Do not push, merge or deploy without the human.
