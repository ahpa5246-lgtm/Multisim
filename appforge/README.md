# AppForge Guild

AppForge is a local, single-user engineering console beside the existing desktop workbench. React and Vite keep the browser build small. Node 24 provides the HTTP runtime and SQLite without an additional service. The API and browser remain on loopback. Project settings and seeded task records persist in `.state/guild.sqlite`.

From this directory, run `npm ci`, then `npm run api` and `npm run dev` in separate terminals. Open `http://127.0.0.1:5173`. Run `npm test` for persistence and validation checks and `npm run build` for type checking and the browser build.

## Contracts and next milestones

- `GET /api/guild` returns the saved mission, task records, audited baseline inventory and read-only instructions.
- `PUT /api/mission` validates and replaces the single mission configuration. Provider and per-agent model fields are preferences. Zero in a budget field indicates an unset limit.
- `tasks.json` seeds new task IDs. Existing records survive restarts and future seed additions.
- Historical CI links are audit evidence. Docker execution controls, actual code changes, independent test execution, cost accounting, scoped memory, SSE, and n8n delivery are later milestones.

## Phase 2 proposal workflow

Set `OPENAI_API_KEY` in the API process environment using your secret manager. In Mission Setup, select `OpenAI` and provide a Responses API model with strict JSON schema support. The credential stays in the server process. Keep secrets out of objectives and preferences.

Starting Scout sends the selected task and baseline audit context, as well as the applicable preferences, to OpenAI. Advance each stage from the Command Center and approve Blueprint's plan before Spark. Quill reviews the proposal. Revisions return to Spark up to the configured retry limit. Blueprint receives a final escalation before the run pauses for intervention. The database keeps one active task workflow and its stage history. A server interruption pauses the checkpoint for explicit continuation. Resume can incur a second provider charge if the interrupted request reached OpenAI.

The provider adapter records token counts from response usage metadata. A positive token budget is checked between requests and can be exceeded by the final request. A positive cost budget blocks execution until a rate source is integrated. The proposal workflow accepts the audited Multisim repository and uses audit context rather than live repository tools. Spark output is text for review. Quill's approval records a reviewed proposal and never marks the task verified.

- `POST /api/run/advance` takes `taskId` and, for an existing run, the current `revision`. It returns the persisted post-stage snapshot.
- `POST /api/run/approve` takes `taskId` and the current plan `revision`.
- The Command Center polls during known active calls. SSE and background execution are later work.

The first proposed mission is MS-001. Scout should verify ngspice's exact-frequency linear AC mode in its manual or source and prove it with a minimal deck. Blueprint should specify how the one-point result reuses existing phasor parsing, AC source selection and solver evidence. Spark should implement the bounded Tk workflow. Quill should run the real RC cutoff check independently and inspect the native UI and full regression output before approval.
