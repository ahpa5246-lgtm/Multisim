# Visual fidelity and design reconstruction

## Capture conditions

A valid comparison requires matching conditions. Keep route, viewport, browser zoom, device scale factor, locale, theme, reduced-motion setting, and scroll position consistent. Record exceptions. Wait for fonts and images to settle before capturing. Disable animations only if doing so is appropriate for both reference and candidate; separately inspect motion when it is part of the experience.

## Extract the design system

Record actual computed values where possible. Do not infer a complete design system from one screenshot.

### Color

Sample:
- Primary, secondary, accent, and neutral colors.
- Page and section backgrounds.
- Text, muted text, links, borders, and focus states.
- Overlay, hover, active, disabled, success, warning, and error colors.

Group near-identical values into tokens only after checking that they serve the same role. Keep gradients and image-derived colors separate from solid tokens.

### Typography

For each role, record:
- Font family and whether it loaded.
- Weight, size, line height, letter spacing.
- Text transform and decoration.
- Width constraints and wrapping behavior.

Inspect hero title, section heading, body, navigation, buttons, captions, and form labels. Font metrics affect line breaks and page height; replacing a font with a visually similar but wider family can create large downstream differences.

### Layout and spacing

Measure:
- Maximum content width and side gutters.
- Header height and sticky behavior.
- Grid columns, row gaps, and column gaps.
- Section padding and vertical rhythm.
- Card dimensions and internal padding.
- Alignment, baseline, and image/text balance.
- Breakpoint changes and overflow.

Record bounding boxes for major landmarks. Distinguish element size from its margin and parent gap.

### Shape and surface

Inspect:
- Border widths and colors.
- Corner radii.
- Shadow blur, spread, and opacity.
- Dividers, outlines, focus rings, and overlays.
- Image crop, aspect ratio, object position, and clipping.

### Imagery and icons

For every major visual asset, record its role, approximate dimensions, crop, aspect ratio, and whether it is a photo, illustration, icon, logo, or decorative texture. Use assets only when the user owns them, has permission, or the license allows reuse. Otherwise create or source a lawful alternative with similar visual weight.

Do not replace designed illustrations with generic emoji or arbitrary geometric placeholders. Recreate the intended visual hierarchy with coherent assets and deliberate composition.

## Responsive reconstruction

Do not assume responsive behavior is a scaled desktop page. Inspect:
- Navigation collapse and mobile menu behavior.
- Column stacking and order changes.
- Card count per row.
- Font scaling and heading wrapping.
- Side gutters and section padding.
- Image crop and focal point.
- Sticky elements, bottom bars, and floating controls.
- Touch target size and horizontal overflow.

Start with 1440, 768, and 390 px. Add widths around observed breakpoints. If the target is fluid, inspect at intermediate widths too.

## Comparison methods

Use the strongest available method and describe what it measures:
- Side-by-side screenshots: best for direct visual review.
- Overlay/wipe: exposes alignment and proportion differences.
- Pixel comparison: detects changed pixels; sensitive to font rendering, antialiasing, dynamic content, and browser differences.
- Perceptual metrics such as SSIM: useful for image similarity, not proof of semantic or functional equivalence.
- DOM/structure coverage: checks element or heading presence, not visual quality.
- Computed-style diff: helps find token and spacing differences but may be noisy.

Never combine these into an unexplained single score. Keep route and viewport scope visible.

## Visual repair order

1. Missing page sections, wrong page structure, or wrong content width.
2. Header/hero geometry, major columns, image placement, and typography.
3. Responsive layout and overflow.
4. Component sizing, spacing, and vertical rhythm.
5. Colors, borders, radii, shadows, and icon details.
6. Fine animation timing and micro-interactions.

Fix shared tokens and shared components before applying one-off overrides. Re-capture after changes.
