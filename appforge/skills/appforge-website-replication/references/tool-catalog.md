# Craft Anything tool catalogue and capability map

## Discover the installed tools first

Craft Anything releases evolve. Never assume that a remembered tool count or identifier matches the installed binary.

If the local CLI exists, inspect its version and live catalogue:

~~~sh
craft-anything-cli --version
craft-anything-cli commands
~~~

The CLI exposes the same engine tools as MCP tools. To connect an agent, use the upstream setup flow or expose the local MCP server:

~~~sh
craft-anything-cli setup
craft-anything-cli mcp
~~~

Use craft-anything-cli mcp --all-tools only when the agent needs the full catalogue and the user accepts the broader tool surface. Prefer the smallest tool set needed for the task. The MCP server runs on the user's computer; a remote AppForge web page does not automatically gain access to that local computer.

The upstream generated reference currently lists **311 engine tools across 17 toolsets**: Essentials, Programs/native code, Apple apps, File formats, .NET apps, Android apps, Java programs, Connected phone/ADB, Websites/browser, Electron and JavaScript, Running programs/runtime, Frida instrumentation, Comparing and rebuilding, Databases, Projects, Engines and settings, and Building. This is the upstream catalogue, not a claim that AppForge exposes all 311 remotely. The exact inventory varies by release. The complete current reference is maintained at:
https://github.com/storytold/craft-anything/blob/main/docs/tools.md

## Website/browser toolset

These are the website-specific tools listed by the upstream catalogue. Use only the tools actually exposed by the connected release.

| Tool ID | Intended use |
|---|---|
| web_browser_connect | Connect to an available browser session. |
| web_pages_list | List open browser pages. |
| web_page_show | Inspect the current page and its visible structure. |
| web_page_js_analyze | Analyze page JavaScript; Deep-mode use only when authorized. |
| web_page_watch | Observe a page over time. |
| web_mcp_tools_list | Discover tools exposed by the page itself. |
| web_page_screenshot_take | Capture a page screenshot. |
| web_snapshots_compare | Compare two recorded page snapshots. |
| web_pixels_compare | Compare two screenshots or pixel captures. |
| web_walkthrough_record | Execute and record an authorized browser walkthrough. |
| web_walkthrough_check | Validate a walkthrough script; validation alone does not prove the actions ran. |
| web_site_open | Open a website target. |
| web_site_capture | Capture a website for reconstruction. |
| web_page_states_capture | Capture visible states such as menus, dialogs, and tabs. |
| web_site_close | Close the active website target. |
| web_site_sign_in | Sign in only with explicit user permission and credentials supplied through a secure supported path. |
| web_site_sign_out | End the website sign-in session. |
| web_standin_build | Build a local stand-in backend for an observed service. |
| web_standin_start | Start the stand-in backend. |
| web_standin_stop | Stop the stand-in backend. |
| web_standin_show | Inspect requests received by the stand-in backend. |
| web_coverage_measure | Measure observed code coverage when available and authorized. |
| web_listeners_list | Inspect event listeners in a permitted target. |
| web_modules_trace | Trace the page module graph; Deep-mode use only when authorized. |

## Supporting tools for a website rebuild

### Evidence and investigation

Use available Essentials tools to keep the work auditable:
- core_target_open, core_target_close, core_session_show, core_targets_list.
- core_evidence_show, core_evidence_export, core_evidence_import, core_evidence_browse, core_evidence_groups_list.
- core_investigation_show, core_brief_write, core_plan_update.
- core_hypothesis_record, core_hypothesis_update, core_finding_record, core_finding_edit.
- core_unknowns_show, core_unknown_add, core_unknown_edit, core_unknown_verify.
- core_handoff_write, core_journal_read, core_report_save, core_report_write, core_overview_show.
- core_feature_find and core_target_triage when they apply to the target.

### Project and build tools

Use the project/build tools when the installed engine exposes them:
- Project: project_list, project_show, project_preview, project_open_folder, project_inbox_answer, project_questions_set, project_approvals_set, project_build_finish.
- Files: build_files_list, build_file_read, build_files_search, build_file_write, build_file_edit.
- Execution and progress: build_checklist, build_command_run.

Never use project deletion, arbitrary command execution, or file writes outside the user's selected project without explicit approval.

## Clean room versus Deep

- **Clean room:** default. Inspect only what a visitor can observe: screenshots, rendered text, measured layout, visible controls, and user-visible states.
- **Deep:** may inspect JavaScript, modules, source artifacts, or other internals. Use only when the user owns the target or explicitly authorizes deeper analysis.

Clean room is an inspection boundary, not a sandbox for the coding agent. The coding agent still has the permissions of the user account running it.

## Tool selection rules

1. Query the live tool catalogue before relying on a tool.
2. Prefer website capture, page inspection, state capture, screenshot comparison, and evidence tools for this task.
3. Use walkthrough recording for real interaction checks. Do not confuse it with walkthrough script validation.
4. Treat every tool result as evidence with a scope and timestamp.
5. If a tool is unavailable, use the agent's browser/Playwright fallback or report the gap.
6. Do not claim that all upstream tools are available merely because the full upstream catalogue is linked here.
7. Do not call unrelated binary, Android, phone, Frida, or database tools for a normal website rebuild.


## AppForge hosted integration boundary

The AppForge website can display the installed upstream catalogue, but its hosted server deliberately uses a much smaller allowlist: screenshot comparison, walkthrough-script validation, and selected investigation/evidence operations. In the current implementation, 15 native tool IDs are callable by the hosted server; the remaining tools are marked local/platform-dependent and require a compatible local Craft Anything installation, target, and permissions. A listed tool is not automatically executable from the AppForge cloud.

The website's own browser capture is a separate Playwright visitor-capture pipeline. It does not mean the hosted server has every upstream browser, desktop, Android, Apple, Frida, runtime, or binary-analysis capability.
