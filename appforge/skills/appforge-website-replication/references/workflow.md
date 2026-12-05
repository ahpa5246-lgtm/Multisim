# Website reconstruction workflow

## The operating loop

Use a repeatable loop, not a single prompt-and-render attempt:

1. Study the reference.
2. Convert observations into a blueprint.
3. Build an independent project.
4. Check it against the reference.
5. Refine the highest-impact differences.
6. Hand off with evidence and limitations.

This mirrors the guided Study → Build → Check → Ready pattern documented by Craft Anything. Keep the workflow, but do not imply that AppForge is the upstream Craft Anything application.

## Phase A — Study

### A1. Scope the site

Create a route inventory. Start with the homepage and then inspect representative page types:
- Landing or homepage.
- Listing or category page.
- Detail or product/article page.
- Search or results page, if present.
- Contact, registration, or other form page, if in scope.
- Important utility routes such as pricing, FAQ, or account screens only when authorized.

Use navigation, visible links, and the sitemap where available. Do not brute-force private paths.

### A2. Capture consistent viewports

Default widths:
- Desktop: 1440 × 900.
- Tablet: 768 × 900.
- Mobile: 390 × 900.

Keep browser zoom, device scale factor, locale, and color scheme consistent. Record the actual viewport and page dimensions. If the page has a breakpoint near one of these widths, add a capture just above and below that breakpoint.

### A3. Capture states

For each important component, record its initial state and relevant alternate states:
- Navigation menu closed/open.
- Dropdown closed/open.
- Tabs selected.
- Accordion collapsed/expanded.
- Dialog closed/open.
- Search empty/results/no-results.
- Form initial/validation/success/error, without submitting a real external form.
- Sticky header before and after scroll.
- Mobile navigation open/closed.

Do not submit payments, registrations, messages, or irreversible actions. Use local test data only in the independent build.

### A4. Record evidence

Use an evidence ledger. Each row should identify:
- Route.
- Viewport.
- State.
- Evidence file or tool result ID.
- Direct observation.
- Inference, if any.
- Confidence: high, medium, or low.
- Limitations.

Keep screenshots, measured data, and notes together in a project-local reference/ or evidence/ directory. Do not overwrite the source captures during refinement.

### A5. Distinguish facts from guesses

Examples:
- Observed: the hero has a two-column layout at 1440 px.
- Inferred: the layout probably changes to one column below a breakpoint.
- Unknown: the exact breakpoint was not observed.

Test inferences at additional widths before treating them as requirements.

## Phase B — Blueprint

Write a project brief before implementation.

### Page map

List routes, page types, shared shell, navigation destinations, and unique sections.

### Component map

Identify repeated components such as:
- Header, navigation, footer.
- Hero and call-to-action.
- Cards, grids, lists, badges.
- Forms and field groups.
- Tabs, accordions, menus, dialogs.
- Tables, filters, pagination.
- Responsive navigation and utility controls.

### Design system

Record design tokens:
- Brand and neutral colors.
- Typography families, weights, sizes, line heights.
- Spacing scale.
- Content widths and grid columns.
- Border widths, radii, shadows.
- Image aspect ratios and crop behavior.
- Icon style and stroke weight.

### Interaction map

For every control, write:
- Trigger.
- Expected state transition.
- Visible feedback.
- Navigation or data effect.
- Keyboard behavior.
- Error and empty states.

### Build plan

Break the work into ordered milestones. Each milestone should have an observable completion condition. Example: shared shell; homepage; secondary routes; interactions; responsive polish; verification.

## Build autonomy and checkpoints

### Auto-style decisions

Proceed independently on reversible implementation choices inside the selected project. Choose a conventional stack when none is specified, reuse existing dependencies, and explain material choices in the progress file. Ask before installing new packages, changing files outside the project, signing in, submitting data, or taking external/destructive actions.

### Progress and resume

Keep APPFORGE-REPLICATION-PROGRESS.md at the project root. Update it after every phase and each verification cycle with:
- Current phase and completion state.
- Routes and viewports covered.
- Evidence file paths and tool result identifiers.
- Files changed and commands executed.
- Passing and failing checks.
- Open unknowns, blockers, and next action.

When resuming, read the progress file, inspect version-control status, and verify the last claimed state before continuing. Preserve reference captures and avoid repeating completed work.

### Refinement budget

Perform at least two genuine visual/functional comparison cycles after the first working build. Continue until no P0/P1 issue remains or the agreed refinement budget is reached. If the budget is exhausted, report the remaining issues and ask whether to continue; do not label an unfinished result Ready.

## Phase C — Build

1. Inspect existing code and preserve the user's stack and conventions.
2. Establish design tokens and shared layout.
3. Build the navigation and page skeleton.
4. Implement the main route and shared components.
5. Add secondary routes and realistic content hierarchy.
6. Implement each interaction as a working behavior.
7. Add responsive rules and asset handling.
8. Run the project's own build and tests before visual comparison.

Do not make one giant component for every page. Do not leave placeholder links, dead buttons, fake search, or decorative controls that appear functional.

## Phase D — Check

Use the same route, viewport, browser state, and capture conditions for both reference and candidate.

Compare:
- First viewport and full page.
- Section order and overall page height.
- Main content width and alignment.
- Header and navigation dimensions.
- Typography and line wrapping.
- Images, crop, and whitespace.
- Component sizes, grid gaps, and vertical rhythm.
- Colors, borders, radii, and shadows.
- Mobile stacking, overflow, and touch targets.
- Functional journeys and keyboard operation.

Keep the comparison honest. A screenshot similarity score is not a behavior score. A DOM coverage score is not a visual score. A successful build is not proof that the design matches.

## Phase E — Refine

For each finding, record:
- Severity: P0 blocker, P1 major, P2 moderate, P3 polish.
- Route and viewport.
- Reference evidence.
- Candidate evidence.
- Root cause or best current hypothesis.
- Concrete change.
- Retest result.

Fix shared root causes before page-specific symptoms. Re-capture affected routes after each meaningful batch. Do not inflate scores or close a finding without a retest.

## Phase F — Ready

A project is Ready only when:
- All agreed routes exist.
- The agreed primary user journeys work.
- The project builds and its tests pass.
- No P0 or P1 issues remain, unless explicitly accepted by the user.
- Desktop, tablet, and mobile captures have been reviewed.
- Known limitations and unverified behavior are disclosed.

Otherwise report Partially ready or Blocked.
