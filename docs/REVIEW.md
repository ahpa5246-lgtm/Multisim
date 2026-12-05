# Review evidence — 2026-10-18

## Delivered foundation
- Empty target inspected through GitHub and git.
- Qucs-S pinned at 46e47e8fabe852a9d6aab41d8a612ff5a78370c1 (upstream VERSION 26.1.1).
- Mature editor retained as submodule; no custom editor or virtual instruments claimed.
- Python build orchestration, RC netlist, analytical validator, failure tests, two CI jobs added.

## Local verification
- `python3 -m unittest discover -s tests -v`: six tests PASS. These test the validator using synthetic analytic data, not the real solver.
- `python3 scripts/verify_rc.py --output reports/rc.json`: FAIL as intended when ngspice is absent. No real numerical result recorded yet.
- `git diff --check`: PASS.
- System package installation blocked by environment setgroups/setuid restrictions; Qt/CMake/ngspice build could not run locally.

## Self-critique
The repository now has an engineering foundation, not a completed Multisim alternative. The Linux CI build is not interactive GUI verification. A passing RC analytic test is not an NI comparison. Windows packaging, custom instruments and ms14 import remain unimplemented. A genuine Multisim file is still needed for interoperability work; a fixture must not be invented.

## Next bounded task
Read CI logs and fix build/simulation failures. Obtain a native Windows build and test placing/wiring/saving/reopening/running an RC schematic. Record screenshots plus actual solver output. Preserve original upstream branding until a reviewed original design is ready.

## Supervision
A bounded hourly follow-up was created for 24 runs starting 2026-10-18 03:15 Asia/Baghdad. Existing general summaries remain separate. Scheduling does not prove a running Codex Cloud session or guarantee tools/quota on future runs.

## Workspace revision — 2026-10-21

User requested a closer match to NI Multisim's interface. This milestone changes the existing independent Tk prototype, not the pinned Qucs-S editor. The previous foundation-only recommendation to preserve the UI is superseded by that explicit request. The mature upstream editor and its notices remain untouched.

### Implemented
- Two compact icon toolbars with original vector artwork, tooltips, keyboard activation and visible selection state.
- Narrow vertical instrument rail; unavailable instruments are disabled and labelled in tooltips.
- In-use component selector and zoom percentage control.
- Resizable spreadsheet area with real component rows linked to schematic selection, properties, placement and undo.
- Component cursor preview without adding anything to the document before placement.
- Reserved status bar space and an RC example that fits the default canvas height.
- GUI tests added to the existing CI workflow using Xvfb.

### Verification
- Python 3.12 / Tcl-Tk 9.0, Linux: `python -m compileall -q prototype/workbench` PASS. This byte-compiles the Python prototype; it is not a compiled Qucs-S binary or Windows package.
- `DISPLAY=127.0.0.1:94 PYTHONPATH=prototype python -m unittest discover -s prototype/tests -v`: 12 PASS, no skips. Includes actual Tk selection, placement/undo, rotation retaining connections, cursor preview, zoom, and scope display from the educational transient solver.
- `python -m unittest discover -s tests -v`: 6 PASS.
- Real ngspice 42: `python scripts/verify_rc.py --output reports/rc.json` PASS, 511 samples, maximum waveform error 0.0000146819 V. Separate backend baseline; this GUI still uses its educational R/C MNA solver.
- Raw RC circuit, ngspice log, sampled data and validation report are committed under `docs/evidence/rc-ngspice42/`.
- Actual Tk window captures at the same 1360 × 850 client size: [before](evidence/workspace-before.png), [after](evidence/workspace-after.png). Linux font/theme rendering differs from native Windows.
- Initial environment attempts failed: package manager privilege drop, missing X server dependencies, and cross-process display connection. Dependencies were extracted locally and Xvfb/tests run in the same command network namespace; subsequent complete GUI run passed. No failures hidden as skipped GUI checks.

### Comparison and limits
Reference: NI Circuit Design Suite Getting Started Guide, page 3, https://download.ni.com/support/manuals/374482h.pdf. Layout comparison covers compact standard/component/simulation toolbars, left hierarchy, white worksheet, right instruments and bottom spreadsheet. It is an original approximation, not pixel parity or copied NI source/artwork.

Qt/Qucs-S compilation remains unverified in this environment; this revision does not change upstream. Native Windows interaction and packaging remain untested. No NI executable, reference measurement exports or real .ms14 fixture are available, so direct numerical parity and file interoperability remain blocked. Advanced instruments remain unavailable.

Next bounded task: run this exact revision on Windows and validate opening, component selection, wiring, save/reopen and scope rendering before producing an installer. Connecting this prototype to ngspice is a separate functional milestone.

## Functional engine/instrument integration — 2026-10-21

User asked for missing functionality and open-source reuse, beyond appearance. Research and functional coverage are documented in `docs/OPEN_SOURCE_AUDIT.md` (19 candidate projects/resources, with links, reuse decisions and explicit gaps). This is a targeted relevant-project survey, not an exhaustive internet search.

### Implemented milestone

- Restricted original adapter to separately installed ngspice, now invoked from the native UI. Old educational core remains for compatibility/testing, but Run no longer uses it.
- Transient / DC operating point / AC analysis with real vectors, original generic diode/LED electrical models, R/L/C, waveform voltage sources and static switches.
- Worker-thread execution, actual process cancellation, queued-success cancellation guard, stale-result rejection, bounded run time and restricted source syntax.
- Scope, generator, differential voltage/RMS/frequency meter, source current/power readings, Bode, threshold trace viewer, sampled voltage spectrum, CSV/raw/netlist/log export.
- `-n` disables spiceinit loading. Malformed source directives/nonfinite values/unsupported kinds fail explicitly.
- Full plan/spec in docs/superpowers. Existing Qucs-S pin and notices unchanged. No third-party source has been copied or vendored by this branch.

### Verification and review

Linux, Python 3.12, Tk9, ngspice42, real Xvfb display: prototype suite includes real solver regressions for RC/RL/DC/diode/switch/sine/AC cutoff, measurement numerical checks, parser/absent-engine/cancellation checks and native UI interactions. Root suite remains required. Python 3.10 grammar is explicitly parsed; native Python3.10/Windows runtime is not locally verified.

Independent review found a Python3.11 f-string grammar incompatibility (fixed), a queued-result cancellation race (fixed with regression test), and false low-frequency spectrum aliases from fixed 512-point reduction (reproduced with 700 Hz becoming 188 Hz, then fixed using automatic non-reducing radix-2 FFT; numerical regression now passes). Finite input sampling and interpolation still limit spectra; the panel states Nyquist/limits.

A repeat GUI invocation failed because stale display 94's lock prevented Xvfb startup; a fresh display is used for the final run. The initial failure is an environment/display failure, not recorded as a pass. See final command/count below.

Actual window captures and solver netlists/logs/tables/CSV: `docs/evidence/ngspice-instruments/`. Transient sample values use adaptive times, not array indices. No NI numerical parity, Qt binary compilation, Windows package or .ms14 interoperability is claimed.

Next bounded task: multi-pin/model schema and validated transistor/op-amp circuits; then structured DC/sweep/noise adapters. The audit records the other tool families, including digital/HDL and RF/network workflows, as missing rather than inheriting their capabilities from candidate repositories.

Final local command: `OCW_NGSPICE=/tmp/ocw-deps/usr/bin/ngspice LD_LIBRARY_PATH=/tmp/ocw-deps/usr/lib/x86_64-linux-gnu bash /tmp/ocw_instruments_final.sh` (starts Xvfb on a fresh TCP display, runs full prototype tests, captures actual instruments, then root tests and byte-compiles): **31 prototype + 6 root tests PASS**, no skips. Sine source evidence: 2 V peak, 1 kHz, measured total RMS 1.414216838 V and frequency 1000.0 Hz. Native Windows and NI binary references remain untested/unavailable. Spectrum provides an auto/explicit upper-frequency display bound; its full record remains preserved.

## Device library and DC sweep — 2026-10-22

- Previous PR #10 CI was inspected: native Python workflow and Desktop foundation both succeeded. The desktop job compiled Qucs-S and uploaded the Linux binary. This is remote Linux build evidence, not Windows/NI parity.
- Reused pinned Qucs-S source/model data, with GPL-2.0-or-later notices and full COPYING under prototype/workbench/data. scripts/import_qucs_devices.py reproduces the compressed catalog deterministically. Parameter order/exclusions derive from Michael Margraf's Basic_BJT/BJT code; descriptions retain model-contributor attribution; op-amp subcircuits retain upstream authors.
- Added 1,226 BJT models plus LM358/LM324/NE5532; three-/five-terminal schematic capture and model assignment; searchable family/model database; Models/BOM/Diagnostics panels; single-source DC sweep dialog and output-vector plot; tested example documents.
- Initial model import skipped femto values because the engineering-prefix parser lacked `f`; fixed with an explicit conversion regression. 18 unsupported source entries remain explicitly listed, not silently simulated.
- First op-amp run failed because the extracted runtime lacked initialized XSPICE polynomial code models. Restored complete ngspice runtime scripts/codemodel paths for testing. Normal installations must include their standard code-model files; failures remain explicit.
- Independent review fixed sweep axes accidentally reaching time-domain meter statistics, prohibited diode-connected BJT topology, and missing descriptive search terms for basic parts. No remaining important findings reported.
- Local Linux/Python3.12/Tk9/ngspice42: every adapted BJT operating-point smoke check passes; all three op-amp followers pass; source sweep has 51 points over 0–5 V. LM358 follower: input 0.2 V, output 0.1999530428 V. Full suite and snapshots are recorded under docs/evidence/device-library.
- A GUI interaction verifies model search, placement, five pins, model provenance, BOM content and sweep rejection by the meter. Pin rotation/save/load, diode-connected NPN/PNP and femto conversion have regressions.
- Public NI documentation and decoder source investigation are in docs/INTEROPERABILITY_RESEARCH.md. Container decoding is not claimed as circuit import.
- Remaining: MOS families, richer ICs/digital devices, hierarchical sheets, advanced analyses, Windows packaging and .ms14 mapping/NI roundtrip validation. Next bounded task is a four-terminal MOS model path with drain/gate/source/bulk mapping and I–V tests.

Final verification: `bash /tmp/verify_devices123.sh` with complete extracted ngspice42 runtime and real Xvfb on display123: **40 prototype tests + 6 root tests PASS, no skips**. One prototype test iterates every one of the 1,226 adapted BJT models. Native UI interactions and actual screenshots completed. Python3.10 grammar and byte-compilation pass. Verification transcript is committed in docs/evidence/device-library/verification.log. Windows and direct NI numerical comparison remain unverified.

## Reference typography, component selector and read-only inspection — 2026-10-22

Compared NI desktop documentation/screens with actual application captures; fixed unavailable Segoe UI fallback, themed tables and headings, neutral grid and title strips. Added component symbol/model details and cleared stale previews on empty searches. This remains an independent interface with substantial visual and functional differences; no exact-match claim.

Added bounded read-only container metadata inspection derived from the pinned ISC decoder. No native import or decompression. JSON export rejects original paths and hardlink aliases. Inspected the MIT multisim-mcp COM implementation: it requires the installed licensed Windows NI product and is not a portable simulator replacement. Details and remaining gaps are in INTEROPERABILITY_RESEARCH.md.

Final local command: `bash /tmp/verify_reference137.sh`, Linux Python3.12/Tk9/ngspice42 with fresh Xvfb display137: **46 prototype + 6 root tests PASS**, no skips; byte-compilation and actual GUI captures complete. Evidence: docs/evidence/reference-ui. Windows rendering, native file roundtrips and direct NI numerical/pixel comparison remain unverified. Next bounded task remains four-terminal MOS model support with real I–V tests.

Independent review found unbounded special/growing-file reads and excessive section allocation. Fixed with regular-file checks, bounded reads and a 4096-section cap; regressions pass.

Final GUI validation initially crashed twice with Tcl_AsyncDelete after repeated window disposal. Test teardown now explicitly collects destroyed Tk windows on their owning main thread before later solver workers can trigger cyclic collection. The full final run passes; the earlier crashed runs are not passes.

## Electronics II course and student-circuit validation — 2026-10-22

Scope: supplied 113-page Electronics II PDF, ten chapters. Read extracted text and reviewed page contact sheets; enlarged the exact numerical diagrams on PDF p25/42/110/113. COURSE_COVERAGE.md distinguishes terminal-level topology coverage, ideal arithmetic, limited generic models and individual exercises not reproduced. No course-completion or NI parity claim.

Implemented 87 editable course/student fixtures with explicit checks and analysis settings. Added JFET N/P, four-terminal MOS N/P and depletion models; pinned Qucs-S SCR/DIAC/TRIAC models; original limited MOS+PNP IGBT equivalent; selected real diode models; current sources, series zero-V current probe, potentiometer and persistent named net aliases. Catalog: 1240 adapted Qucs-S entries plus 11 explicitly original educational models. Rebuild is deterministic using both import scripts. Six selected model names absent from those upstream libraries are explicitly listed rather than fabricated. Full notices retained; TI TLC555 block was inspected but not copied under an assumed GPL permission.

UI: searchable experiment browser and Load/Load-and-Run; selected-analysis toolbar/F5; explicit AC input source; new families in palette/picker; pin order/provenance; named instrument nodes; scope A/B cursors and delta measurements; branch-current probe in meter; label spacing and worksheet height adjusted. Labelled modular fixtures are electrically editable but are not copies of the textbook diagram artwork. No screenshots are included in the user response.

Failures found during exploratory real-solver runs and corrected:
- AC excitation went to the first supply instead of signal input. Added explicit AC source and regression; full BJT/JFET frequency response now tests gain and attenuation.
- ngspice interpreted zero pulse width as its default pulse behavior, making the supposed triangle incorrect. Emit explicit nonzero width with preserved period; derivative fixture checks both polarities.
- Full bridge with ideal floating output had a singular common-mode transient. Fixtures now state 100-megohm leakage paths and source resistance; no global hidden gmin alteration.
- Early amplifier and integrator captures retained startup effects. Extended the measurement interval and used actual-time-based settled checks, not sample-index assumptions.
- Review caught a diode-connected PNP in the IGBT equivalent; corrected its collector/emitter topology and added a current-gain test (2.1 A under the stated synthetic parameters) that the erroneous series-diode equivalent cannot pass.
- Unknown diode model typo silently selected a generic diode. Now explicit Generic is allowed and unknown named models fail. Invalid saved net aliases reject before installation into the UI. Tests cover both.
- Attached aliases follow pin motion/rotation; model numbering is unchanged through persistence. Net labels are excluded from physical BOM/isolated-pin counts.

Final local verification: `bash /tmp/verify_course151.sh`, fresh Xvfb TCP display151, Python3.12/Tk9/ngspice42: **56 prototype + 6 root tests PASS, no skips**, byte-compilation succeeds. The prototype solver test iterates all 87 course fixtures; existing test still iterates all 1226 BJT models. Additional selected FET/diode catalog smoke tests pass. Python3.10 grammar check passes; native Python3.10/Windows runtime untested. Native GUI interaction checklist under evidence includes experiment load/run, matched analysis, AC/Bode, DC sweep, meter/probe, semantic node names, actual scope cursor deltas, picker and experiment-result checks. Independent review reports no remaining material correctness findings; review-agent solver tests were skipped because its environment did not have ngspice, so only the root's explicit complete-runtime runs are counted as solver evidence.

`python scripts/verify_course.py --output /tmp/course-final-evidence` with the same complete extracted runtime: **87/87 PASS**. Exact generated decks, solver logs and measurement bounds/results are committed compactly under docs/evidence/electronics-course. Full raw CSV/tables are reproducible with `--raw`; compact committed evidence does not claim to contain those full tables. Source PDF digest is recorded without redistributing the user's file.

Example results: p110 integrator slope −5341.514 V/s versus ideal −5319.149 V/s and settled swing 2.708 Vpp; p113 idealized differentiator −4.4/+4.4 V. p25 finite-beta bias VCE=2.45778 V differs from textbook's stiff-divider/0.7 V approximation 1.95 V and is explicitly reported as such.

Remaining: not every numerical/related exercise or manual graphical construction is reproduced; exact manufacturer models for selected absent names; full temperature/noise/tolerance/thyristor-quadrant validation; realistic IGBT switching; 555/digital/HDL/MCU/ADC/DAC/transformer/relay families; NI trigger/timebase controls, hierarchy, Windows packaging and .ms14 conversion. No NI executable/reference data is available. Native Qt added-control integration is unverified; this milestone exercises the independent Python workbench. Next bounded task: complete the individual textbook numerical-example ledger and add selected exact manufacturer models, then a separately licensed 555/digital path with timing regressions.

CI caught Python3.11 rejecting a reused quote inside the new course-UI f-string, although local Python3.12 and its feature_version grammar flag accepted it. Moved page formatting outside the f-string. The earlier grammar-only check is insufficient to certify an older interpreter; actual Python3.11 CI is required before merge.


## 2026-10-24 — Classic CAD shell redraw (PR #14)

- Compared against NI's public *Getting Started with NI Circuit Design Suite* Chapter 2 screen anatomy, not proprietary binaries or icons.
- Changed only the independent Tk editor shell: three-tier command/component toolbars, visible X11/Windows menus, original distinct instrument icons, responsive notebook/dock appearance, project explorer with real actions, styled searchable model selector, zigzag ANSI resistor symbol, consistent pin and junction paint order, bottom results/status chrome.
- The electrical terminal coordinates, document serialization, device database, solver routines and separate Qucs-S submodule were not changed.
- Added `prototype/tests/test_classic_ui.py` to assert real project actions, part placement, symbol render layers and native widgets.
- Added `prototype/scripts/capture_classic_ui.py` with GitHub Actions Xvfb/Pillow capture to upload **actual running Tk app** PNGs of the workbench, component dialog and generator, not mockups.
- At branch revision `2432d365d`, Linux workbench workflow: **passed** including Python compile and GUI tests; subsequent screenshot expansion is retested by the pull request workflow.
- Blocking parity gates: specific NI release pixel comparison unperformed; Windows high-DPI/manual click audit still needed; native Multisim project format interoperability, advanced instrumentation and equivalent NI simulation outputs still missing.
- Acceptance: screenshots must contain a readable menus/toolbars/workspace with real RC wiring and modal picker; new GUI tests must pass before merging.

## AppForge Phase 0 — 2026-11-28

- Local experimental branch starts at `42e0ab2`. Recursive Qucs-S pins confirmed.
- Independent Ubuntu/ngspice 42/Xvfb baseline: 6 root and 63 prototype tests passed, zero skips. All 87 course fixtures passed. Standalone RC maximum sample error was 14.682 µV.
- Current remote workbench and RC jobs passed. Current Qt job was cancelled at compilation, with an earlier Linux build success recorded separately.
- See [audit](APPFORGE_AUDIT.md) and [inventory](APPFORGE_INVENTORY.json) for commands, evidence limits and per-feature findings. The next bounded AppForge milestone is the local Phase 1 foundation.

## AppForge Phase 1 foundation — 2026-11-28

- Added the React/TypeScript Guild console and loopback Node/SQLite API in `appforge/`. The five views reflect the saved mission, seeded roadmap, audited history and explicit unavailable states for future runtime integrations.
- Selected MS-001, single-frequency AC measurement, as the first planned Multisim mission. Acceptance includes a real RC phasor check, differential input handling, Tk interaction and AC sweep regression.
- `npm --prefix appforge run build` passed type checking and asset compilation. `npm --prefix appforge test` passed three checks for restart persistence, mission validation and task dependency validation. Loopback HTTP smoke passed read/write, invalid settings and foreign-origin rejection.
- Initial dependency audit flagged Vite 7.3.6. Updated the exact pin to 7.3.8 and reran build and tests. `npm --prefix appforge audit --cache /workspace/work/npm-cache` reported zero vulnerabilities.
- `sites-preview start /workspace/Multisim/appforge` timed out waiting for browser relay readiness on port 4173. Browser interaction and responsive layout remain unverified.
- Next bounded work is a persisted agent workflow with real provider calls and independent review. No AppForge mission has run yet.

## AppForge Phase 2 proposal workflow — 2026-11-28

- Added persistent Scout, Blueprint, Spark and Quill proposal stages, explicit plan approval, dependency gates, revision-checked stage transitions, bounded Spark retries, Blueprint escalation, and paused recovery. The OpenAI Responses adapter sends immutable instructions separately from project data and records provider-reported input and output usage.
- `npm --prefix appforge run build` passed. `npm --prefix appforge test` passed seven fixture-backed tests, including four-stage progression, approval, revision feedback, escalation, interruption, and structured provider responses. The local HTTP smoke check rejected a missing credential, foreign origin, and unavailable approval without creating a run.
- `python3 -m unittest discover -s tests -v` and `python3 scripts/verify_rc.py --output /tmp/rc.json` passed in Ubuntu 24.04 with ngspice 42. Six tests passed and the real RC run had 511 samples with 14.682 µV maximum error.
- The browser preview relay timed out on port 4173. Browser interaction and live provider calls remain unverified. The API has no OpenAI credential in this environment.
- Spark produces an implementation proposal and Quill reviews that proposal. No target code has been executed or modified by the workflow. The next bounded task is to verify all four stages with a configured real provider before using MS-001 for implementation and independent circuit testing.

## Render deployment preparation — 2026-11-28

Hosted mode serves the compiled React app and the existing API from one Node process, binds Render's port, requires a configured HTTPS origin and password, and supports a configurable SQLite data directory. Local loopback development remains available. The public health route reveals only service health.

Verification: `npm --prefix appforge run build` passed and `npm --prefix appforge test` passed seven tests. A hosted-mode HTTP check passed health, password challenge, frontend/API reads, rejection of a foreign origin, and acceptance of the configured origin. No live Render deployment or browser review has yet been performed. Render ephemeral storage needs a persistent disk for durable mission settings and history. OpenAI execution still requires a configured key and model.

## Guild interface redesign — 2026-11-28

The Command Center pairs a woven indigo background and brass navigation with original pixel scenery and four gold trading cards. Cards reveal the shared server role instructions and edit the existing saved agent preferences. The four role prompts now give each agent a distinct voice. Local development and hosted routing use the same frontend.

The Vite build and seven existing Node tests passed. Chromium verified hover, keyboard activation, touch activation, 320px reflow, and saving a custom instruction across a reload and Mission Setup. Desktop screenshots of the hosted build were visually inspected locally. The separate hosted save attempt timed out waiting for its confirmation, while the same browser save flow passed with the local development proxy. Render rollout and live agent responses were not verified.

## Agent card motion and UI registry integration

Added Tailwind CSS v4 and shadcn registry configuration to the existing Vite/TypeScript app. Adapted the public Aceternity cube demo's isometric renderer for the guild banner and integrated Magic UI's Marquee and Interactive Hover Button. Aceternity's expandable-card registry URL returned HTTP 401. The guild cards use an independently implemented Motion transition and native dialog.

The production build and all seven existing tests passed. Chromium verified desktop hover expansion, saving custom instructions, Escape and focus return, keyboard reopen, and 320-pixel touch layout with reduced motion. The lazy WebGL chunk produces a Vite size warning. The local browser test exercised the no-WebGL fallback. Render rollout was not verified.

### AppForge restart and Gemini model recovery

- Command Center can restart a stopped run at Scout after confirmation. It clears that run's results and logs and preserves Mission Setup.
- If the previously recommended Gemini 2.5 Flash model returns 404, AppForge checks Google's model catalog with the configured key and retries with a supported Flash Lite model from its allowlist. The execution log identifies the replacement.
- `npm --prefix appforge test` passed all nine tests, including simulated 404 recovery and restart. `npm --prefix appforge run build` passed with Vite warnings about client directives and bundle size.
- Next check: run Scout on Render using the configured key. The fixture does not establish live model access.

### AppForge visual workbench

- Added source and history links, workflow stage status, a recorded desktop screenshot, browser narration, and an interactive ideal RC illustration.
- `npm --prefix appforge run build`, `npm --prefix appforge test` (9 tests), and `git diff --check` passed. The desktop application and solver are outside this change. Next check: open the deployed Command Center and try the preview and narration on the target browser.

### AppForge prototype gallery

- Replaced the existing desktop screenshot in the showcase with an explicit build-status view. Added original ideal RC waveform graphics and brass gallery details. The proposal workflow still receives existing workbench evidence.
- Steamworks screenshot guidance informed the distinction between a concept and a runnable build. No third-party artwork was imported.
- Checked with `npm --prefix appforge run build`, `npm --prefix appforge test`, and `git diff --check`. Next milestone: define the inputs and artifact destination for an independent build.

### General AppForge missions

- The hosted workflow takes the destination and feature brief from Mission Setup. Each changed brief gets its own task, and the prior run is archived. The seeded audit and circuit showcase are removed from the hosted dashboard and provider input.
- Reproduced the missing task for a different GitHub repository, then verified the regression with `npm --prefix appforge test` (10 passed). The production build and `git diff --check` passed. No desktop or solver code changed.
- The workflow remains proposal-only. Next milestone: isolated implementation, acceptance testing, and authorized artifact publishing.

### Static website generation

- A reviewed mission can request a standalone HTML artifact from the configured provider and download it. AppForge stores it with that run and does not execute or publish it.
- The regression test failed before generation existed and now verifies the review gate, artifact persistence, and duplicate prevention with a simulated provider. All 11 tests, the production build, and the diff check passed.
- Next check: run a real provider on Render and verify the generated website against its acceptance criteria. Repository publishing is separate.

### AppForge commitment agreements

- Reviewed missions now generate Markdown commitment drafts. The operator can preview the draft and explicitly publish it to a new branch derived from the target repository's default branch.
- Configure a fine-grained `APPFORGE_GITHUB_TOKEN` on the server for the intended repository with Contents read/write. No token is transmitted to the browser.
- `npm --prefix appforge test` passed 12 tests, including simulated publishing and GitHub request checks. `npm --prefix appforge run build` and `git diff --check` passed. Local Chromium captured the sample draft and publishing control.
- Next check: deploy and publish one approved agreement with a real model and a token for a test repository.

### Browser application output

- Reviewed missions can generate and download a standalone HTML application independently of the agreement artifact. Generated code remains unverified and is not executed by AppForge.
- All 13 server tests, the production build, and the diff check passed. The new test uses a fixture provider. Next: verify live provider output against a bounded numerical workbench brief and compare behavior to its acceptance criteria.

### Automatic browser application flow

- A repository and app name can define a mission without a custom brief. The automatic build button advances the server through agent review and requests a browser artifact.
- Fourteen tests passed, including a numerical mission using a simulated provider. The production build and diff check passed. Live generation, browser verification of model output, and application publishing remain open.

### Repository discovery for application missions

The existing desktop project in `prototype/` provides a useful integration example: the Tk editor wraps real ngspice behavior and preserves source provenance and test evidence for the pinned Qucs-S-derived catalog. The new Scout discovery step searches GitHub, filters on reported license metadata, reads bounded README excerpts, and passes that candidate evidence to the planning and generation stages. It does not install or execute candidate code.

For an original numerical workbench, [GNU Octave](https://octave.org/about) is the candidate when MATLAB-style scripts matter. Its GPL obligations and language differences require review. [Python Control](https://python-control.readthedocs.io/en/latest/response.html) provides transfer functions and step/Bode analysis for a Python-based workbench. [JupyterLab](https://github.com/jupyterlab/jupyterlab) provides an existing file browser, editor and console for a browser-hosted workbench. A bounded first lesson should enter and save a script, run it, inspect variables, and plot the step response of a known first-order system.

Verification: 15 tests, production build, and diff check passed. The discovery fixture checks the GitHub request and recognized-license filter. Next milestone: pin and run a numerical engine in an isolated runtime and verify the first lesson with a reference response.

### Capability search and pinned evidence

- Scout accepts up to four capability lines in a mission brief and searches them independently. The report links to resolved commits and shows the retrieved README excerpt and repository file listing where available.
- A local AppForge Scout run reached live GitHub for GNU Octave, Python Control, and JupyterLab. The model response was simulated. See [retrieval evidence](evidence/appforge-discovery/capabilities.json) and [the local report](evidence/appforge-discovery/research-report.png).
- All 15 tests, the production build, and the diff check passed. No numerical engine was run and MATLAB parity was not tested. Next: run a pinned engine against identical university scripts and compare the raw numeric results and supported errors.

### Numerical coursework acceptance example

- AppForge now asks Blueprint for measurable acceptance cases and Quill to reject unsupported parity claims and inert controls.
- [Control Studio](../examples/control-studio/index.html) is a manually implemented acceptance example, separate from the generated application pipeline. Chromium exercised the form, plot, CSV export and unstable-system rejection. SciPy 1.17.0 independently verified 101 samples in two cases at absolute tolerance 1e-12. Maximum response errors were 1.11e-16 and 1.67e-16.
- [Screenshot and CSV evidence](evidence/control-studio/) accompany the example. [MATLAB reference script](../examples/control-studio/reference.m) is provided but was not run in this environment. No MATLAB parity or agent generation is claimed.
- `npm --prefix appforge test` (15 tests), `npm --prefix appforge run build` and `git diff --check` passed. Next milestone: collect authenticated reference output and connect a sandboxed acceptance runner to AppForge artifacts.

### Automatic application release gate

- The operator can start one build, verify, and publish job. A separately configured acceptance service provides check results bound to the HTML digest and suite ID. Publication creates a new GitHub branch only after all returned checks pass.
- `npm --prefix appforge test` passed 16 tests, including the release path with fixture provider, verifier, and publisher. A test proves failure and digest mismatch block publication. The production build and diff check passed.
- No trusted verifier deployment, generated MATLAB workbench, MATLAB runtime comparison, or live application push was verified in this run. Next milestone: provision the acceptance worker and capture comparable MATLAB reference output.

### Aegis final review

- Aegis is the fifth agent on the verified publication path. It sees Scout research, the current attempt's decisions, the generated artifact, and independent check results. Its report and four role directives are persisted. The numeric score is the percentage of verifier checks passed, not a claim of product parity.
- Below 70%, the engine discards the active attempt's output and research and starts from Scout with corrections, preserving the audit log and cumulative token usage. The configured retry limit bounds rebuilds. GitHub publication also requires every check to pass and Aegis to accept.
- `npm --prefix appforge test` passed 17 tests including a 50% to 100% fixture rebuild. The production build and diff check passed.
- [MATLAB R2026a CI](https://github.com/ahpa5246-lgtm/Multisim/actions/runs/46176605001) compared 101 recorded samples from the manually built Control Studio example. Maximum time error was zero and maximum response error was 5.5511151231257827e-16, within 1e-12. The check did not compare pixels or an agent-generated build.

### Public reference research for Scout

- Scout now gathers public documentation leads and visual references by application name alongside GitHub discovery. It can send a bounded Wikimedia image to the configured model, persists only reference metadata, and forwards the report to planning, generation, and final review.
- [Local MATLAB trial](evidence/appforge-target-references/matlab-scout.json): live endpoints returned six web links, two image references, and four repository candidates. A fixture model received the fetched image in Scout and the persisted report in Blueprint. Chromium checked the Reports UI and [captured it](evidence/appforge-target-references/references-panel.png).
- The server tests, production build and diff check passed. The trial did not generate a MATLAB-like application with a live provider or compare an interface to MATLAB R2026a. Next check: run the deployed workflow with a vision-capable provider and verify a generated workbench against a versioned acceptance suite.

### Browser acceptance worker

- Added a separate verifier service that runs operator-authored interaction and numeric CSV checks against the exact HTML digest in isolated Chromium. It refuses to start on a Docker host without cgroup limits.
- The 19 existing AppForge tests and two verifier unit tests passed. A host Chromium run exercised the runner with the trusted manual Control Studio example: all 101 SciPy reference samples passed, an unstable model could not export, and a deliberately doubled response failed the numeric check.
- Local Docker deployment is blocked: the first image build ran out of disk and its temporary layers were removed. The smaller image build hit dependency retrieval issues, and the local Docker daemon reports no cgroup driver. The separate GitHub workflow tests the full authenticated worker on a runner with resource controls.
- No live model credentials or hosted session were available, so no agent-generated MATLAB-compatible workbench was produced. Next check: verify the worker in CI and connect it to a deployed AppForge mission with a trusted reference suite.

### Pinned interface component handoff

- Scout now produces a structured inventory of tools and workflows. AppForge resolves repository names against discovery results, retrieves bounded source excerpts at pinned commits, and passes the inventory to planning, generation, and final review.
- A local MATLAB study used live web and GitHub requests to retrieve four Octave source excerpts for the editor, file browser, console, and variable workspace. A fixture supplied the mappings and model replies. Blueprint, Spark, and Quill received the evidence. Chromium verified all four entries in the report.
- [Report screenshot](evidence/appforge-interface-inventory/scout-inventory.png) and [source locations](evidence/appforge-interface-inventory/matlab-octave.json) record the result.
- All 21 AppForge tests, the production build, and the diff check passed. No upstream checkout was built or modified, and no MATLAB-like application was generated. Next step: a vetted source checkout and development worker for multi-file application builds.

### Live local model mission and escalation

- Added a loopback llama.cpp provider and smaller model inputs while preserving the full research record. The live trial exposed a nested JSON problem, now resolved using a native Scout schema. An explicit Blueprint rejection pauses the workflow and exhausted Quill retries now run the escalation review automatically.
- `npm --prefix appforge test` passed all 26 tests. `npm --prefix appforge run build` and `git diff --check` passed.
- [Live local run evidence](evidence/appforge-local-model/numerical-workbench-run.json) records real Qwen3 model output and token counts. Scout produced an inventory. Quill rejected the proposed standalone implementation twice, and Blueprint completed the escalation. The run paused without generating or publishing an application. No MATLAB equivalent was tested.
- Next bounded milestone: allow an isolated source-project build to integrate a vetted runtime instead of requiring a single standalone HTML file.

### Candidate review for automatic application builds

- The automatic path now asks Spark to generate HTML before Quill's review. Quill receives the exact candidate; a rejected candidate and its review feedback are supplied to the next generation attempt.
- The reviewed artifact is saved only when Quill accepts that candidate. Existing independent verification and publication rules still apply.
- The AppForge tests and production build passed. Candidate revision was exercised with a fixture model; no live numerical workbench was generated in this check.

## AppForge blueprint interface review

Based on experimental-development at 46ed56b. All 63 AppForge server tests passed. TypeScript and Vite production build passed. Chromium exercised six navigation destinations at both viewport sizes, paused and resumed the ticker, opened and closed a keyboard-activated agent dossier, and edited the target application field. No document overflow on any tab. External provider runs and native tool execution were outside this visual check. [Before and after captures](appforge-atlas/README.md).

## AppForge brass palette and animated plates

The six blueprint plates retain the existing navigation and controls. The original Guild colors and brass frames now surround the blue drafting paper. The authored SVGs use articulated motion for up to five seconds on entry. The reduced-motion test initially found an externally rendered SVG still moving in Chromium. Rendering the six trusted local assets inline fixed that issue.

Production build and 63 server tests passed. The browser opened all six sections at widths of 320, 390, 768 and 1440 pixels with no horizontal overflow or uncaught page errors. Consecutive captures differed on every plate at 390 and 1440 pixels and were identical with reduced motion at 320 and 768 pixels. Mission field editing, keyboard dossier open/close and ticker pause/resume were exercised. Mobile sizes are Chromium emulation. [Desktop](appforge-atlas/guild-motion/courier-1440.png) · [Mobile](appforge-atlas/guild-motion/courier-390.png) · [Flight capture](appforge-atlas/guild-motion/courier-flight.gif).

## Continuous guild illustrations and capture inspection

All six mechanical plates animate while visible, with a shared saved pause preference and system reduced-motion support. [Browser recording of all six plates](appforge-atlas/guild-motion/six-workshops.gif). The Website Studio chunk loads on demand. Production build reported a 148.77 kB gzip entry chunk and an 8.37 kB gzip Studio chunk. No timing benchmark was taken.

Chromium verified all six plates, pause/resume and reload persistence at 1440 and 390 pixels, plus static rendering at 320 pixels with reduced motion. No document overflow occurred. Two generated JPEG study fixtures were imported through the Studio UI into an isolated local server. The overlay slider reached both endpoints using the keyboard, the review filter hid observed matches, and the remaining mobile finding selected the 390 px viewport. All 63 server tests and the production build passed.
