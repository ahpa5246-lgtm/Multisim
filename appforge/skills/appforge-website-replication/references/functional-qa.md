# Interaction, accessibility, and functional QA

A website replica is incomplete if it only resembles a screenshot. Every visible control needs an intentional, testable behavior.

## Build an interaction inventory

For each control, record:
- Route and component.
- Accessible name or visible label.
- Input or trigger.
- Expected state change or navigation.
- Expected feedback.
- Keyboard behavior.
- Error, loading, disabled, and empty states.

Include navigation, links, buttons, menus, tabs, accordions, search, filters, pagination, dialogs, forms, media controls, and responsive menus when present.

## Test user journeys

Choose the primary journeys the user actually needs. Examples:
- Navigate from the homepage to a detail page and back.
- Open and close the mobile navigation.
- Search for a term and clear the search.
- Apply and reset a filter.
- Change tabs and verify the content changes.
- Expand and collapse an accordion.
- Open and dismiss a dialog with Escape.
- Validate a form locally with safe test data.
- Use keyboard navigation and activate controls with Enter or Space.

Do not submit data to the original site. Do not make purchases, send messages, create accounts, or trigger irreversible actions. For the independent build, use local mock data or a local stand-in backend.

## Functional acceptance

For each journey:
1. Start from a known route and state.
2. Perform the documented action.
3. Verify the visible result.
4. Verify URL changes when navigation is expected.
5. Verify the resulting state survives only as long as intended.
6. Check for console errors and failed requests.
7. Record the evidence and outcome.

A script validator does not prove that a browser session executed. Use an actual recorded walkthrough or browser interaction for execution evidence.

## Accessibility baseline

Check:
- One clear page-level H1 and logical heading order.
- Semantic landmarks and meaningful button/link names.
- Labels for inputs and clear error associations.
- Alt text for meaningful images; empty alt for decorative images.
- Keyboard focus visibility and sensible tab order.
- Dialog focus entry, containment, and restoration.
- Escape behavior where appropriate.
- Sufficient contrast for text and controls.
- Reduced-motion support for nonessential motion.
- Touch targets that are usable on mobile.

Do not claim full WCAG conformance from an automated scan alone. Report the checks actually performed.

## Technical checks

Run the project's own lint, typecheck, build, and test scripts when available. Then use a browser to check:
- Console errors.
- Failed network requests.
- Broken local assets.
- Horizontal overflow at all agreed widths.
- Unexpected page height or clipped content.
- Layout shift after fonts/images load.
- Direct navigation to nested routes and refresh behavior.
- Loading, empty, and error states.

If the project has no test scripts, say so and add only proportionate checks; do not invent a passing test suite.
