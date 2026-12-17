---
name: AgriSafe
description: Blockchain-backed agricultural traceability, dressed in Apple's material language — calm grouped surfaces, frosted chrome, one living green.
colors:
  primary: "#167a55"
  primary-deep: "#0e4d36"
  pale: "#e8f5ee"
  paper: "#edf1ed"
  card: "rgba(255, 255, 255, 0.68)"
  fill: "rgba(255, 255, 255, 0.55)"
  ink: "#182019"
  muted: "#4f5a52"
  faint: "#616d65"
  hairline: "rgba(24, 46, 32, 0.11)"
  chrome: "rgba(250, 252, 250, 0.58)"
  aura-mint: "rgba(126, 211, 172, 0.36)"
  aura-sky: "rgba(129, 176, 214, 0.26)"
  aura-gold: "rgba(214, 184, 120, 0.16)"
  success: "#1b7a4b"
  success-soft: "#e8f7ee"
  danger: "#c9001b"
  danger-soft: "#ffecec"
  warning: "#9a4a00"
  warning-soft: "#fff4e0"
  info: "#005bb5"
  info-soft: "#eaf3ff"
  gold: "#ff9f0a"
typography:
  display:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif'
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.14
    letterSpacing: "-0.028em"
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif'
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.012em"
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.47
    letterSpacing: "-0.011em"
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", system-ui, sans-serif'
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.008em"
  mono:
    fontFamily: '"SF Mono", ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace'
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
rounded:
  sm: "10px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "28px"
  pill: "999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  8: "32px"
  10: "40px"
  12: "48px"
  16: "64px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 18px"
    height: "44px"
  field:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "18px"
  status-pill:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.primary-deep}"
    rounded: "{rounded.pill}"
    padding: "0 9px"
    height: "22px"
  nav-item-active:
    backgroundColor: "{colors.pale}"
    textColor: "{colors.primary-deep}"
    rounded: "{rounded.sm}"
    height: "40px"
---

# Design System: AgriSafe

## Overview

**Creative North Star: "The Quiet Ledger"**

AgriSafe is a record that many hands touch: a farmer registers a lot, an agent takes custody, a lab passes a test, a distributor receives a bundle, a consumer scans a pack. The interface has to make that chain feel legible and calm at every handover, on a government desk and on a phone in a field. It borrows Apple's material grammar rather than its marketing surfaces: system typography, frosted glass sheets over a living porcelain field lit by soft aurora light, hairline separators, and one living green.

The density is deliberately quiet. Pages open with a single tightly tracked title and a short secondary line, then one unified stat strip, one green primary action, and one inset list. Nothing floats in a bordered-card grid; separation comes from grouping and hairlines, not from drawing a box around every thought. State is carried by Apple's functional tones — green, amber, red, blue — while brand green is reserved for the action and the active place.

Motion is physical but restrained. Presses compress by 3%, navigation and modals decelerate on an exponential curve, and the two authored moments — the farm-to-city custody journey on the auth panel and the verification seal — are the only places allowed to perform. Reduced-motion, reduced-transparency, and increased-contrast preferences are first-class fallbacks, not afterthoughts.

**Key Characteristics:**
- Aurora-lit porcelain ground with frosted glass sheets and 1px hairline separators.
- System sans for every voice; monospace only for identifiers, quantities, and wallet addresses.
- One brand green (`#167a55`) on primary actions, active navigation, and the mark; functional state colors stay separate.
- Frosted glass on the frame and on content sheets; the record stays legible at every blur level.
- 44px minimum touch targets; 12–16px continuous radii; 28px only for the auth card.
- Tabular numerals on stats, quantities, dates, and IDs; negative tracking that grows with size.

## Colors

A cool, near-neutral field with a single green pulse and Apple's functional state palette.

### Primary
- **AgriSafe Living Green** (#167a55): primary buttons, active navigation, brand mark, links, focus border. Hover deepens to `#126b4a`; pressed to `#0f5c40`.
- **Deep Canopy** (#0e4d36): auth panel base, active nav text, hover text on quiet controls.
- **Mist Green** (#e8f5ee): active nav fill, quiet positive tints, value chips.

### Secondary
- **Harvest Gold** (#ff9f0a): estimated-value emphasis and attention markers only; never a decorative fill.

### Neutral
- **Porcelain Field** (#edf1ed): the app field, lit by drifting mint, sky and harvest-gold aurora.
- **Glass Sheet** (`rgba(255,255,255,0.68)`): grouped lists, cards, focused inputs.
- **Glass Fill** (`rgba(255,255,255,0.55)`): resting input and secondary-button fill.
- **Record Ink** (#182019): headings, values, row IDs.
- **Muted Slate** (#4f5a52): body support and page subtitles.
- **Faint Graphite** (#616d65): labels, metadata, placeholders; still ≥4.5:1 on the field.
- **Hairline** (`rgba(24, 46, 32, 0.11)`): every separator, chrome edge, and table rule.
- **Chrome** (`rgba(250, 252, 250, 0.58)`): frosted bars over flowing content.

### Functional states
- **Verified Green** (#1b7a4b / #e8f7ee), **Recall Red** (#c9001b / #ffecec), **Attention Amber** (#9a4a00 / #fff4e0), **Ledger Blue** (#005bb5 / #eaf3ff). Text always uses the darker tone on its soft tint; never gray.

### Named Rules
**The One Green Rule.** Brand green is used on at most one primary action per view, the active navigation item, and the mark. Everything else that needs color is a functional state.

**The Hairline Rule.** Separate with a 1px hairline or a change of surface, never with a border plus a shadow plus a fill on the same element.

**The Legible-Glass Rule.** Glass is a material, not a decoration: the frame is thickest (30px), content sheets thinner (16px), and every surface keeps text at 4.5:1. Never stack blur on blur - a blurred row inside a blurred sheet - and never let a record surface drop to where its text is unreadable. A record you can see through is only trustworthy when you can still read it.

## Typography

**Display Font:** system SF stack (`-apple-system`, SF Pro Display/Text) with Inter fallback
**Body Font:** the same system stack
**Label/Mono Font:** SF Mono / JetBrains Mono for identifiers and measurements

**Character:** native and self-effacing. The interface never performs a typeface; it performs hierarchy — tight tracking at display sizes, generous line height in prose, tabular figures wherever numbers are compared.

### Hierarchy
- **Display** (600, 30px desktop / 26px mobile, 1.14, -0.028em): page titles. One per view; balanced wrapping.
- **Headline** (600, clamp 34–48px, 1.04, -0.038em): auth-panel headlines only.
- **Title** (600, 15px, 1.3, -0.012em): section and card headings.
- **Body** (400, 15px, 1.47, -0.011em): prose and row metadata; page subtitles cap at 68ch.
- **Label** (600, 13px, -0.008em): form labels, buttons, nav groups, pills.
- **Mono** (600, 13px, -0.01em): lot IDs, QR tokens, wallet addresses, quantities.

### Named Rules
**The Tracking-With-Size Rule.** Negative tracking grows with size: -0.011em at 15px, -0.028em at 30px, -0.038em at 48px. Never exceed -0.04em.

## Layout

A fixed 252px frosted sidebar from 900px up, a sticky 56px top bar, and a centered content column capped at 1120px. Content padding steps from 36/40px to 40/44px at 900px and 44/52px at 1280px. Page rhythm is title, subtitle, primary action row, then grouped content; stat strips sit between the header and the list.

Below 900px the sidebar is replaced by a 56px top bar with the mark and a fixed bottom tab bar capped at five items. Touch targets stay at least 44px; the bottom bar reserves `env(safe-area-inset-bottom)`. Form pages become one column, stat strips become two columns with an odd final cell spanning both, and long identifiers wrap rather than forcing horizontal scroll.

Grouped lists own their surface: one frosted glass sheet, rows separated by a hairline, 13–18px vertical padding, and a 16px radius at the corners. Spacing is intentionally uneven — tight inside a row, generous between sections.

## Elevation & Depth

Depth is a hybrid of tonal layering and one soft ambient shadow. Resting cards are flat white on the cool field with a hairline only when the edge needs definition; the default card shadow is `0 1px 2px rgba(0,0,0,0.035), 0 10px 30px -22px rgba(0,0,0,0.18)`. Interactive rows lift to `0 2px 6px rgba(0,0,0,0.04), 0 18px 40px -24px rgba(0,0,0,0.22)`; modals use `0 32px 90px -24px rgba(0,0,0,0.35)` with a dimmed, blurred scrim.

Frosted glass is the second depth signal: blur 30px with 160% saturation on the frame, 16px on content sheets, and a soft veil on the modal scrim. The field behind the glass drifts slowly (transform only), so the material shifts without repainting what sits on it.

### Shadow Vocabulary
- **Ambient card** (`0 1px 2px rgba(0,0,0,0.035), 0 10px 30px -22px rgba(0,0,0,0.18)`): resting grouped surfaces.
- **Lift** (`0 2px 6px rgba(0,0,0,0.04), 0 18px 40px -24px rgba(0,0,0,0.22)`): hovered rows, menus, popovers.
- **Pop** (`0 32px 90px -24px rgba(0,0,0,0.35)`): modal sheets only.

### Named Rules
**The Resting-Flat Rule.** Surfaces are flat at rest. Shadow appears as a response to state — hover, lift, or modal focus — never as decoration around every card.

## Shapes

Continuous rounded rectangles, sized by role: 10px for nav items and small chips, 12px for buttons and fields, 16px for cards and stat strips, 20px for modals, 28px for the auth card, and 999px for status pills. Corners are concentric: a 16px card holds 10–12px controls with at least 12px inset so the curves do not clash.

Borders are 1px hairlines, never double rules. The brand mark is the one deliberately dimensional shape: a 10px-radius green tile with a 1px inner highlight and a soft green cast. Form fields are filled, borderless at rest, and gain a green border plus a 4px translucent ring only on focus.

## Components

### Buttons
- **Shape:** 12px radius, 44px minimum height (32px compact, 48px large), 18px horizontal padding, 600 weight at 14px.
- **Primary:** AgriSafe green fill, white text, subtle inner top highlight; hover `#126b4a`, active `#0f5c40`, press scale 0.97.
- **Secondary:** iOS fill background with ink text; hover steps to `#e9e9ef`.
- **Ghost / ghost-danger:** transparent with green or red text; tinted background only on hover.
- **Disabled:** primary switches to `#e9e9ee` fill with `#8e8e93` text, never a faded green; other variants drop to 45% opacity.

### Status pills
- **Style:** 22px tall, 999px radius, 9px side padding, 12px semibold text; soft functional tint behind the darker functional tone.
- **Usage:** lot, test, custody, and verification states. One pill per row; never stack two state pills unless one is a recall flag.

### Cards and grouped lists
- **Corner Style:** 16px; auth card 28px.
- **Background:** frosted glass over the porcelain field; nested cards are not allowed.
- **Shadow Strategy:** ambient card at rest; see Elevation.
- **Border:** hairline on card sections and row dividers, never a full border plus shadow.
- **Internal Padding:** 18px for card bodies, 14–18px vertical per row.

### Inputs and fields
- **Style:** 44px high, 12px radius, translucent white fill, 15px ink text, 13px semibold label above.
- **Focus:** white fill, green 1px border, `0 0 0 4px rgba(22,122,85,0.14)` ring.
- **Placeholder:** `#616d65` at full opacity — legible, never ghost-gray.
- **Error / disabled:** danger text and soft red fill; disabled fields keep the ink value but reduce chrome opacity.

### Navigation
- **Desktop:** 252px frosted sidebar, 34px mark tile, role beneath the brand, 40px nav items with 18px stroke icons. Active item is a Mist Green pill with deep green text; a 12px uppercase group label separates role tools from Account.
- **Mobile:** 56px top bar with mark and brand, fixed bottom tab bar with 19px icons and 10.5px labels. Active tab turns green; press compresses to 0.94. Exactly one nav item is active — the longest matching route wins.

### Signature: stat strip
One white sheet divided by 1px hairlines, not four separate cards. Values are 28px semibold tabular numerals; labels are 12.5px muted. On mobile the strip becomes a 2-column grid and an odd final stat spans both columns.

### Signature: verification seal
A 96–112px soft mint disc with a 1px green ring, a 46px stroke check drawn on entry, and a 0.86→1 scale settle. The seal is the only place a stamp-like scale is allowed; it must remain a single decelerating move, not a bounce.

### Illustration
- **Farm-to-city panel:** the supplied `src/assets/farm-to-city.png` raster is the auth stage; a gold custody trail, station rings, and a travelling produce token are drawn over it in the image's own 1672×941 coordinate space. The artwork pre-dates this design system; no license or attribution file exists in the repository, so its provenance must be confirmed by the project owner before external distribution.
- **All other imagery** is authored SVG: one consistent 1.6–2.2px stroke, round caps, no emoji or unicode glyphs standing in for icons.

### Named Rules
**The 44px Rule.** Every interactive target measures at least 44×44px — buttons, fields, nav items, icon buttons, and tab bar cells. 32px compact controls are allowed only in dense desktop table headers, never on a touch layout. Spacing around a target is part of its size: a visually smaller control may keep a 44px hit area through padding.

## Do's and Don'ts

### Do:
- **Do** use the aurora-lit porcelain field and frosted glass sheets for content; separate with hairlines.
- **Do** keep one brand-green primary action per view and let functional tones carry state.
- **Do** set display type at 30px/600/-0.028em (26px on mobile) and body at 15px/1.47.
- **Do** use tabular numerals for every quantity, date, ID, and stat.
- **Do** give every touch target at least 44px and keep press feedback at scale 0.97.
- **Do** let fixed chrome blur; keep content surfaces opaque.
- **Do** honor reduced motion, reduced transparency, and increased contrast.

### Don't:
- **Don't** reintroduce the warm-paper, beige, or serif-display world this system replaced.
- **Don't** put a border, a shadow, and a fill on the same resting surface.
- **Don't** stack blur on blur, or let a glass surface drop below 4.5:1 text contrast.
- **Don't** use colored halos, zero-offset glows, or gradient text.
- **Don't** use a kicker or eyebrow label above a heading; the heading carries itself.
- **Don't** use monospace for prose or button labels — only identifiers, amounts, and addresses.
- **Don't** mark more than one navigation item active; the deepest matching route wins.
