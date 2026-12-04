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

## Render web service

The existing local development commands continue to use loopback. Hosted mode serves the built interface and API together behind HTTP Basic authentication.

Create a Render **Web Service** using this repository and the branch `appforge/experimental-development`. Use the repository root as the root directory so the audit inventory remains accessible.

- Build command: `npm --prefix appforge ci && npm --prefix appforge run build`
- Start command: `node appforge/server/index.ts`
- Health check path: `/healthz`
- Node version: `24` (set environment variable `NODE_VERSION=24`)
- Set `APPFORGE_HOSTED=true`.
- Set `APPFORGE_PASSWORD` to a unique, random password of at least 16 characters in Render's environment settings. The site username is `appforge`.
- Set `APPFORGE_PUBLIC_URL` to the exact HTTPS origin of the Render service, such as `https://your-service.onrender.com`, without a trailing path. Update it if the service URL changes.
- Optionally set `OPENAI_API_KEY` in Render's environment settings to enable provider calls. Select an appropriate model in Mission Setup.

To retain the SQLite database across restarts and deployments, attach a Render persistent disk and set `APPFORGE_DATA_DIR` to its mount path. Without a persistent disk, Render's ephemeral filesystem can discard mission settings and run history. Disk availability and cost depend on your Render plan. Use one service instance with this SQLite database.

The hosted password protects the site and the API. Set it before starting the service and share it only with trusted users. Hosted mode refuses to start without the password and HTTPS origin. This is a single-user service with shared credentials. The OpenAI key remains server-side. Provider calls incur the configured provider's charges. Existing features and the current proposal-only limitations are unchanged.

### Gemini provider

For a free-tier evaluation, create a key for your own Google AI Studio project and confirm its model and rate limits. Set `GEMINI_API_KEY` in the API server environment or in Render's Environment settings. In Mission Setup enter `Gemini` as the provider and a supported structured-output model ID from AI Studio. Starting Scout sends the task and audit context to Gemini. Google may use free-tier prompts and responses to improve its products. Keep private material out of free-tier runs. The agent approval workflow is the same as for OpenAI.

### Automatic application publishing

Configure the model provider and `APPFORGE_GITHUB_TOKEN` with Contents write
access to the selected destination. Configure an operator-controlled acceptance
service with `APPFORGE_VERIFIER_URL` (HTTPS), `APPFORGE_VERIFIER_TOKEN`, and
`APPFORGE_VERIFIER_SUITE`. The acceptance service runs outside the AppForge
server and must isolate generated code from the network and credentials.
AppForge sends the HTML, SHA-256 digest, suite ID, application name, repository
and objectives as JSON via POST. The service must run independent tests and return
`{ "digest": "...", "suite": "...", "checks": [{ "name": "...", "passed": true }] }`.
Use a suite that covers the intended workflows and uses trusted references.
The model cannot select this endpoint or report its own results as test evidence.

In Command Center, **Build, verify, and publish to GitHub** starts the workflow
and authorizes creating a new branch in the selected repository. AppForge blocks
publication on missing, mismatched, or failing evidence. Review check results
and the published commit link in the Workbench. This path currently supports
standalone HTML artifacts. A trusted acceptance service and any proprietary
reference runtime must be provisioned separately.

### Published target references

Scout searches public web results and Wikimedia Commons using the mission's
application name. No screenshot upload or additional search key is required.
Search excerpts, image source links, and reported licenses appear in
**Blueprints & Reports**. When a supported Wikimedia image can be downloaded
within the size limit, Scout receives it as visual input. Use a model that
accepts image input. The other agents receive the reference report and Scout's
findings. Search results are leads and may describe different releases.

For a verifier implementation that runs trusted browser acceptance suites in
Docker, see [the browser acceptance worker](verifier/README.md).

### Scout tool inventory

Scout records named controls and components with their observable workflows.
Each entry can point to a discovered repository and a source path supported by
the research. AppForge checks the repository name and recorded commit before
retrieving a bounded text excerpt from GitHub. Unmapped tools and missing
excerpts appear as gaps in **Blueprints & Reports**. Blueprint, Spark, Quill,
and Aegis receive the inventory as research evidence. This step does not clone
or execute upstream projects.

### Local models

AppForge can use a text model served by llama.cpp on the AppForge machine.
Set `APPFORGE_LOCAL_MODEL_URL` to its HTTP loopback origin (for example
`http://127.0.0.1:9931`). Run the model server on `127.0.0.1`, choose
**Local** in Mission Setup, and enter the model's alias. The server must
support JSON-schema responses through `/v1/chat/completions`. AppForge
uses provider-reported token counts and does not send reference image bytes
to this text adapter. Published research links and excerpts are still
included in agent inputs. The endpoint cannot be entered or changed by a
mission.


## Operational tabs

- **Blueprints & Reports:** live persisted execution report, plan approval, file manifest/progress, independent acceptance results, diagnostic details, agreement, publication link, and JSON export. Changing missions preserves historical reports. Restarting a run archives the preceding report.
- **Memory Vault:** scoped lessons stored in SQLite. Independently passing acceptance checks produce verified evidence entries identified by artifact digest. Verified evidence is injected as untrusted context into later calls for the same repository and application. Manual operator notes can be created, searched, filtered and deleted, but are not automatically promoted to verified evidence. Deleting verified memory suppresses recreation of that entry.
- **Courier & Alerts:** local notifications generated from persisted workflow transitions and events, unread counts, acknowledgement, optional manual or automatic HTTPS webhook delivery, HTTP response status, retry, and attempt history. An interrupted delivery is marked failed (remote outcome unknown); retries carry the same idempotency key. The receiving workflow should deduplicate that key.

All three tabs use the same SQLite database as the mission. The dashboard currently returns up to 100 recent reports, 500 lessons, and 500 alerts; automatic dispatch also processes older pending alerts directly from the database. Reports are summaries, not full source backups. For a hosted deployment, attach a persistent disk and configure `APPFORGE_DATA_DIR` to retain data across redeployments.

External delivery is opt-in. In Render or your local server environment set `APPFORGE_WEBHOOK_URL` to your own HTTPS webhook endpoint (for example an n8n production webhook), optionally `APPFORGE_WEBHOOK_TOKEN` for Bearer authorization, and `APPFORGE_WEBHOOK_AUTO=true` for automatic delivery. Without the URL, local notifications still work. The server sends only the event ID, event label, generic summary and timestamp; project source, credentials and full model responses are not sent. Do not put credentials in mission settings. HTTP success indicates receiver acceptance, not proof that a downstream email or chat notification was delivered. Failed requests can be retried manually.

Run `npm test` and `npm run build` for server and compile checks. For actual browser acceptance, from the appforge directory run `npm --prefix verifier ci`, `./verifier/node_modules/.bin/playwright install --with-deps --only-shell chromium`, then `node verifier/operations-ui.mjs` (ports 4174 and 5173 must be free). The browser test uses a temporary SQLite database and no paid provider or external webhook.

## Original Craft Anything native engine

The pinned Linux x86_64 package is v0.6.1-nightly.20261204.47284095854.1.g43e0021289ee. `npm run craft:install` verifies the published SHA-256 and extracts the original CLI without installing the desktop app. Render builds attempt this installation; failure is shown as unavailable, not simulated. Set `APPFORGE_CRAFT_CLI` to an absolute path to a trusted local executable on another platform. The Website Studio Native Engine panel displays the live tool catalog and invokes `web_pixels_compare` (layout and SSIM) and `web_walkthrough_check` (script syntax only). Results are scoped to the mission, saved to SQLite and supplied as qualified evidence to the agents. The server does not expose arbitrary shell commands, native file analysis, sign-in, or arbitrary MCP execution. For the full engine on an authorized local workstation, run `craft-anything-cli --clean-room mcp --all-tools` and consult upstream documentation; the hosted integration deliberately exposes only bounded offline operations. It now also provides 13 original investigation tools: briefing, plan, hypotheses, findings, handoff, unknowns, evidence and journal, using a separate native .cany workspace per mission under APPFORGE_DATA_DIR. The actual native project persists on a persistent disk; the AppForge result ledger is SQLite. A local MCP launcher (`npm run craft:mcp -- /absolute/path/to/project.cany`) starts the original engine in clean-room mode for an explicitly chosen local workspace. Device and runtime tools remain local/platform-dependent, not exposed to arbitrary remote callers. The pinned release is upstream software under MIT OR Apache-2.0; see upstream source and notices. Browser measurements remain available without native engine.\n
Whole-site comparison derives a repair backlog directly from the current stored reference and candidate captures across every observed route and viewport. It records missing captures, multiplicity of headings/controls/form fields/landmarks, overflow, document height and accessibility differences. Export the report in Website Studio; it is automatically attached to later agent contexts. A structural match never establishes functional parity.
