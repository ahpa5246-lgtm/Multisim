# AppForge Guild

Phase 1 is a local, single-user engineering console beside the existing desktop workbench. React and Vite keep the browser build small. Node 24 provides the HTTP runtime and SQLite without an additional service. The API and browser remain on loopback. Project settings and seeded task records persist in `.state/guild.sqlite`.

From this directory, run `npm ci`, then `npm run api` and `npm run dev` in separate terminals. Open `http://127.0.0.1:5173`. Run `npm test` for persistence and validation checks and `npm run build` for type checking and the browser build.

## Contracts and next milestones

- `GET /api/guild` returns the saved mission, task records, audited baseline inventory and read-only instructions.
- `PUT /api/mission` validates and replaces the single mission configuration. Provider and per-agent model fields are preferences. Zero in a budget field indicates an unset limit.
- `tasks.json` seeds new task IDs. Existing records survive restarts and future seed additions.
- Historical CI links are audit evidence. Live provider calls, orchestration, token/cost accounting, Docker execution controls, memory curation, and n8n delivery are subsequent milestones. The console identifies the unavailable surfaces and does not accept credential values in this phase.

For Phase 2, keep one local orchestration worker and store phase checkpoints and append-only events in SQLite. Provider adapters receive immutable role instructions and separate untrusted project input. Gate repository writes and external actions through server-owned policy. Add SSE when there are real events to replay. Keep the Tk application and Qucs-S outside the Guild runtime. For scoped semantic memory, compare local indexed embeddings with a managed vector service after evidence volume and deployment needs are known.

The first proposed mission is MS-001. Scout should verify ngspice's exact-frequency linear AC mode in its manual or source and prove it with a minimal deck. Blueprint should specify how the one-point result reuses existing phasor parsing, AC source selection and solver evidence. Spark should implement the bounded Tk workflow. Quill should run the real RC cutoff check independently and inspect the native UI and full regression output before approval.
