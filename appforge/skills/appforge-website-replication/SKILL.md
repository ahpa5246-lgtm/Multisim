---
name: appforge-website-replication
description: Rebuild an authorized website as a polished, responsive implementation. Use for website cloning, visual recreation, UI reconstruction, frontend reverse engineering, or systematic comparison against a reference site.
compatibility: Requires a skills-compatible coding agent with project file access and browser automation, or an optional Craft Anything CLI/MCP connection. No AppForge API key is required.
metadata:
  author: AppForge
  version: "1.0.0"
---

# AppForge Website Replication

## Mission

Reconstruct the observable experience of a website in a separate, maintainable project. Work from evidence, not guesses. Follow the same disciplined loop throughout:

**Study → Blueprint → Build → Check → Refine → Ready.**

The goal is not a screenshot-shaped mock-up. The result must reproduce the site's important pages, visual hierarchy, responsive behavior, navigation, and user-visible interactions.

## Important capability boundary

This skill is a portable instruction package. It does not contain an AI model, grant browser or filesystem permissions, or provide an API key. It requires an AI agent that can edit project files and use a browser or browser automation. A local model, an agent subscription, or an existing signed-in coding agent can be used; no AppForge API key is needed.

Never claim to have inspected, clicked, built, tested, or compared something unless the available tool actually performed that action and returned evidence.

## When this skill applies

Use it when the user asks to recreate, clone, reproduce, rebuild, or visually/functionally match a website from a URL, screenshots, or an authorized local reference.

If the target URL is missing, ask for it. If permission to inspect is unclear, ask one concise question before active inspection. Do not ask the user to repeat details already supplied.

## Operating rules

1. **Preserve the user's project.** Inspect the current directory, project instructions, package scripts, and version-control status before changing files. Do not overwrite unrelated work. If no project exists, create a clearly named project directory.
2. **Default to clean-room inspection.** Observe the public site as a visitor: screenshots, rendered text, visible DOM, computed layout, styles, links, and user-visible states. Do not read source code, private bundles, or internal files unless the user owns the target or explicitly authorizes deeper inspection.
3. **Respect access boundaries.** Do not bypass logins, paywalls, CAPTCHAs, rate limits, DRM, anti-bot controls, or access restrictions. Do not harvest personal data or submit forms. Ask before signing in or using credentials.
4. **Keep evidence separate from inference.** Label each conclusion as Observed, Inferred, or Unknown. Record blocked routes and failed captures instead of inventing their contents.
5. **Build an independent implementation.** Recreate layout and behavior, not protected source code. Use original, licensed, or user-authorized assets. Do not reuse logos, brand marks, photography, copy, or proprietary assets without permission.
6. **Do not stop at the first render.** Compare the result at the same routes and viewport sizes, produce a prioritized repair list, fix the highest-impact gaps, and repeat.
7. **Use tools honestly.** Discover the actual tools available in this session. Tool names in a reference catalogue are not proof that the current agent can call them.
8. **Ask before consequential actions.** Do not publish, deploy, purchase, create external accounts, send messages, delete data, or run destructive commands without explicit approval.

## Autonomy, approvals, and resumability

Use an Auto-style default for low-risk, reversible work inside the selected project: inspect, plan, edit project files, run the project's existing checks, and refine without asking about every small implementation choice. State the choices you made.

Pause and ask before:
- Installing or upgrading dependencies or browser binaries.
- Running commands with effects beyond the selected project.
- Reading or writing files outside the selected project.
- Signing in, handling credentials, submitting forms, or contacting external services.
- Deleting data, changing system settings, pushing commits, merging, publishing, or deploying.

If a choice is minor and reversible, choose a sensible default and record it. If it changes scope, cost, privacy, or architecture materially, ask one concise question.

Maintain a project-local progress file named APPFORGE-REPLICATION-PROGRESS.md. Record the current phase, scope, completed work, evidence locations, tests run, unresolved questions, and the next concrete action. Save a checkpoint after Study, Blueprint, Build, and each Check/Refine cycle. On resume, read this file and inspect the repository status before continuing; do not repeat completed work blindly.

Default refinement budget: perform at least two meaningful comparison-and-fix cycles after the first working build. Continue while P0/P1 gaps remain. Stop when the agreed acceptance threshold is reached, the remaining gaps are minor and documented, or the user-defined time/iteration budget is exhausted. Never manufacture a likeness score or declare Ready solely because the budget ended.

Do not publish or deploy automatically. A Ready project means it has passed the agreed local checks and is ready for the user to review; external release requires separate approval.

## Required workflow

### 0. Capability preflight

- Identify available browser, screenshot, DOM inspection, interaction, terminal, filesystem, and image-comparison tools.
- If Craft Anything is connected, read the tool reference at references/tool-catalog.md and discover the installed catalogue. Prefer its website capture, page-state, walkthrough, evidence, comparison, and project tools when available.
- If Craft Anything is not connected, use the agent's native browser tools. If a local browser is needed, use Playwright only when installed or after the user approves installation.
- If no browser or filesystem capability exists, explain the limitation and request a capable environment. Do not pretend the skill alone supplies those tools.

### 1. Establish scope and permission

Record:
- Reference URL and allowed domain(s).
- Whether the user owns the site or has permission to inspect it.
- Pages and user journeys in scope.
- Required output directory and preferred framework, if specified.
- Whether the task is a clean-room recreation or an explicitly authorized deeper study.

Do not silently expand a single-page request into a full-site crawl. Start with the homepage and the key routes implied by the user's request.

### 2. Study the reference

Follow the study workflow in references/workflow.md.

At minimum:
- Inspect the page at 1440 px, 768 px, and 390 px widths, unless the user specifies other devices.
- Capture full-page and above-the-fold screenshots.
- Record title, headings, navigation, page sections, visible text hierarchy, links, buttons, forms (labels and structure only), images, and footer.
- Measure major section bounds, columns, gaps, padding, typography, colors, borders, radii, shadows, and image ratios.
- Inspect menus, tabs, accordions, dialogs, dropdowns, and other important states when safe and permitted.
- Identify links and routes that matter; sample representative page types rather than assuming every page is identical.
- Record limitations such as blocked content, dynamic data, unavailable fonts, geolocation differences, and failed network requests.

Create an evidence ledger with one entry per page/state/viewport. Keep the original screenshots unchanged.

### 3. Write a blueprint before implementation

Create a concise but actionable plan containing:
- Page and route inventory.
- Shared layout and reusable components.
- Design tokens and typography scale.
- Responsive breakpoints and layout changes.
- Interaction/state inventory.
- Asset plan and licensing notes.
- Implementation sequence.
- Acceptance checks and unresolved questions.

Do not begin by scattering unrelated components across the codebase. Establish a coherent information architecture and shared visual system first.

### 4. Build the independent project

- Reuse the existing stack when the user already has a project. Otherwise select a maintainable stack appropriate to the task.
- Implement the shared shell, typography, design tokens, navigation, and page structure before fine detail.
- Build reusable components for repeated patterns.
- Match the reference's proportions, hierarchy, whitespace, density, and responsive composition; avoid generic placeholder boxes.
- Use real content structure and meaningful states. Do not create inert buttons or fake form submissions.
- Keep assets local where practical. Preserve source URLs and license/permission notes for external assets.
- Implement mobile behavior deliberately; do not merely shrink the desktop layout.

### 5. Check and refine

Follow references/visual-fidelity.md and references/functional-qa.md.

For each in-scope route and viewport:
- Capture the candidate using the same browser conditions as the reference.
- Compare side by side or with an overlay.
- Use pixel or perceptual comparison only when the tool supports it; report the exact metric and its scope.
- Compare structure, text hierarchy, controls, image placement, spacing, typography, colors, and page height.
- Run the important interaction journeys and verify their outcomes.
- Check console errors, failed requests, broken links, horizontal overflow, keyboard access, and basic accessibility.
- Maintain a repair backlog with severity, evidence, and a concrete fix.
- Fix P0/P1 issues first, then repeat captures. Never report a metric as proof of functional equivalence.

### 6. Ready and handoff

Deliver:
- Project location and implemented routes.
- Short description of the architecture and key components.
- How to install dependencies and run the project.
- Tests and browser checks actually completed, with results.
- Visual comparison summary for each checked viewport.
- Remaining gaps, blocked routes, assumptions, and unverified behavior.
- A clear statement of whether the work is ready, partially ready, or blocked.

Use references/report-template.md. Do not claim perfect parity unless every agreed acceptance check has passed.

## Reference files

Load only the references needed for the current step:
- Workflow and evidence ledger: references/workflow.md
- Craft Anything tool catalogue and fallback map: references/tool-catalog.md
- Visual fidelity checklist: references/visual-fidelity.md
- Interaction and functional QA: references/functional-qa.md
- Permissions and clean-room rules: references/permissions.md
- Agent setup and no-key workflow: references/agent-setup.md
- Acceptance report template: references/report-template.md
- Official source map and attribution: references/source-map.md
- Full upstream 311-tool index: references/upstream-tool-index.md


### Independent offline parity lab

For an authorized self-contained reference HTML and candidate HTML, use
`scripts/parity_lab.py` from this package. It integrates Playwright
(browser interactions), Pillow and NumPy (pixel difference maps),
scikit-image (SSIM), Beautiful Soup and lxml (static HTML regressions).
Install the pinned versions from the script's docstring in a separate
virtual environment only after approval. Run it on a disposable,
network-isolated machine/container without credentials.

- `python scripts/parity_lab.py --unit-test --out parity-unit`: deterministic image, HTML and suite-validation controls.
- `python scripts/parity_lab.py --self-test --out parity-selftest`: counter, calculator and persisted-value browser fixtures, with intentionally broken negative controls.
- `python scripts/parity_lab.py --reference reference.html --candidate candidate.html --suite suite.json --out parity-evidence`: operator-authored independent functional assertions, screenshots before and after interaction at 1440/768/390 px, changed-pixel masks, SSIM and JSON evidence.

Treat every failure or blocked browser as unverified; never substitute a
passing unit test for functional acceptance. Default thresholds are 3%
changed pixels (RGB channel difference >16) and SSIM ≥0.97, adjustable
by the operator in the suite. These thresholds are not universal
quality guarantees. The tool does not cover live backends, external
assets, full accessibility compliance or entire multi-page applications.
It is a local companion tool, not a new hosted endpoint.

Upstream projects (installed as packages; not copied into this repository):
[Playwright](https://github.com/microsoft/playwright-python),
[Pillow](https://github.com/python-pillow/Pillow),
[NumPy](https://github.com/numpy/numpy),
[scikit-image](https://github.com/scikit-image/scikit-image),
[Beautiful Soup](https://www.crummy.com/software/BeautifulSoup/),
[lxml](https://github.com/lxml/lxml). Preserve their upstream licenses.
