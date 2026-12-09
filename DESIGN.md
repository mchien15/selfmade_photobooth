---
name: Photobooth
description: A browser photobooth on warm paper that dresses itself for Noel, one themed world per visit.
colors:
  paper: "#fbf6ee"
  paper-surface: "#f4ebdf"
  cocoa-ink: "#3b2a26"
  cocoa-muted: "#735f59"
  hairline: "#e3d5c5"
  milky-rose: "#f6e2de"
  rosewood-ring: "#b35a6b"
  star-gold: "#a67c1e"
  screen-light: "#fff4e6"
  button-text: "#fffaf5"
  kraft: "#d8b893"
  kraft-dark: "#c9a27a"
  on-kraft: "#5a443d"
  noel-wine: "#6e1a25"
  noel-pine: "#2f4a3a"
  gift-field: "#7c1d27"
  gift-ink: "#f6ead9"
  paper-field: "#f7f0e5"
  pine-ink: "#f3e7d3"
  card-cream: "#fbf7f1"
  card-white: "#fffdf9"
typography:
  script-title:
    fontFamily: "'Great Vibes', cursive"
    fontSize: "116px"
    fontWeight: 400
    lineHeight: 0.9
  display-caps:
    fontFamily: "'Playfair Display Variable', 'Times New Roman', serif"
    fontSize: "80px"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "0.02em"
  headline:
    fontFamily: "'Playfair Display Variable', 'Times New Roman', serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
  section-label:
    fontFamily: "'Playfair Display Variable', 'Times New Roman', serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.25
  body:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  rule-caps:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
    letterSpacing: "0.38em"
  meta:
    fontFamily: "'Be Vietnam Pro', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.14em"
rounded:
  thumb: "12px"
  tab: "12px"
  mat: "20px"
  panel-noel: "24px"
  panel: "32px"
  pill: "9999px"
spacing:
  card-gap: "8px"
  grid-gap-phone: "16px"
  panel-pad: "20px"
  grid-gap-laptop: "32px"
components:
  button-primary:
    backgroundColor: "{colors.cocoa-ink}"
    textColor: "{colors.button-text}"
    rounded: "{rounded.pill}"
    padding: "10px 32px"
  button-primary-noel:
    backgroundColor: "{colors.noel-wine}"
    textColor: "{colors.button-text}"
    rounded: "{rounded.pill}"
  button-scene-gift:
    backgroundColor: "{colors.gift-ink}"
    textColor: "{colors.noel-wine}"
    rounded: "{rounded.pill}"
    padding: "17px 44px"
  pill:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "40px"
  pill-selected:
    backgroundColor: "{colors.milky-rose}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.pill}"
  picker-card:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.mat}"
    padding: "8px"
  picker-card-selected:
    backgroundColor: "{colors.milky-rose}"
  flow-card-noel:
    backgroundColor: "{colors.card-cream}"
    textColor: "{colors.cocoa-ink}"
    rounded: "{rounded.panel-noel}"
    padding: "20px"
---

# Design System: Photobooth

## Overview

**Creative North Star: "The Dressed Shop Window"**

Out of season the booth is a warm paper kiosk: cream ground with a faint fibre grain, cocoa ink, hairline edges, one cocoa primary button per screen, and a milky-rose tint for whatever is selected. In the Noel season (1 Dec to 6 Jan, local time) the same kiosk is dressed like a shop window. Each visit draws one theme at random (`gift`, `paper` or `pine`) and keeps it for every screen: the field colour, the ink, the button colour and one real-material decoration all come from that theme.

Start and result are a fixed, non-scrolling scene: a themed field with grain and vignette, a photo strip held by a theme-specific holder (satin ribbon cross, perforated card with a print slot, or a tilted print under mistletoe), the greeting lockup, slow ambient motion (bokeh, glints, snow) and one centred call to action. Capture and review put the tools on cream cards that float on the same field, with no snow and no decor inside the camera.

**Key Characteristics:**
- Paper, not glass: grain noise, kraft, satin and wax textures; no blur panels, no gradients on controls.
- One world per visit; the theme never changes mid-session.
- The strip is the hero; decor frames it and never touches a control.
- Every control is a pill or a rounded card; selected state is a tint plus a ring, never a colour swap alone.

## Colors

Warm, low-chroma paper neutrals with a cocoa ink; Noel swaps in deep wine or pine and a cream ink.

### Primary
- **Cocoa Ink** (cocoa-ink): body text and, out of season, the primary button fill.
- **Noel Wine** (noel-wine): the primary button and selected ring on cream cards in the `gift` and `paper` themes; the ink of the `paper` field.
- **Noel Pine** (noel-pine): the same role in the `pine` theme, and the `pine` field colour.

### Secondary
- **Milky Rose** (milky-rose) with **Rosewood Ring** (rosewood-ring): the selected state of pills, tabs, countdown options and picker cards. In Noel themes the ring follows the theme accent.
- **Star Gold** (star-gold): sparse four-point stars on the out-of-season start and result screens only.

### Tertiary (Noel fields)
- **Gift Field** (gift-field) with **Gift Ink** (gift-ink): deep red field, cream text and cream scene buttons.
- **Paper Field** (paper-field) with Noel Wine ink: the light theme; snow gets a soft brown shadow so it reads on cream.
- **Pine Field** (noel-pine) with **Pine Ink** (pine-ink): green field with faint vertical stripes.

### Neutral
- **Paper** (paper): page ground, pill and mat fill. **Paper Surface** (paper-surface): panels, picker cards, chips.
- **Cocoa Muted** (cocoa-muted): secondary text. **Hairline** (hairline): borders, step lines, scrollbars.
- **Card Cream** (card-cream) and **Card White** (card-white, `paper` theme only): the floating tool cards on the Noel field, and the paper behind every strip.
- **Screen Light** (screen-light): the "Đèn màn hình" fill light and the shutter flash.
- **Kraft / Kraft Dark / On Kraft**: the out-of-season result gift tag; text on kraft uses on-kraft.

**The Contrast Test Rule.** Every text pair passes 4.5:1 and every ring or graphic 3:1; `src/styles/tokens.test.ts` enforces it, including each theme accent against the cream card. A new colour pair gets a line in that test.

**The Theme Owns The Accent Rule.** Primary fill, selected ring and field ink are set by `html[data-theme]` and `.field[data-theme]`. Components use `accent`, `rose-ring`, `--btn`, `--btn-ink` and `--ink`, never a theme hex.

## Typography

**Display Font:** Playfair Display Variable (with Times New Roman)
**Body Font:** Be Vietnam Pro, weights 400/500/600 (with system-ui)
**Script Font:** Great Vibes (Noel greeting only)

**Character:** A bookish serif for names and headings over a plain Vietnamese-ready sans; the script is reserved for the greeting.

### Hierarchy
- **Script title** (400, 116px at 1440×800, scaled by `--u`; `min(16vw, 8.6dvh)` on phones, line-height 0.9): "Merry / Christmas" in `gift` and `paper`.
- **Display caps** (400, 80px scaled, 0.02em, uppercase): the `pine` title, with script initials.
- **Headline** (600, 1.875rem; 1.5rem on short laptops): the capture picker title.
- **Section label** (italic, 1.125rem): labels over option groups in review.
- **Body** (500, 0.875rem): pills, cards, hints. Buttons use 600.
- **Rule caps** (500, 11–12.5px, 0.3–0.38em, uppercase, flanked by short rules): "Wishing you a", "& a happy new year", the result date.
- **Meta** (600, 0.75rem, 0.14em, uppercase, muted): counts next to headings.

**The Script Is A Greeting Rule.** Great Vibes appears only in the greeting lockup. Controls, labels and Vietnamese copy are always Be Vietnam Pro.

## Layout

- **Laptop** (≥1024px, verified at 1440×800 and 1366×650): every flow screen fits the viewport with no page scroll. A header (64px: wordmark plus a four-step bar) sits over a 62/38 grid: the stage card on the left, the work panel on the right, gap 32px, page padding 32px. Lists scroll inside the panel. A `short` variant (max-height 700px) tightens gaps and shrinks the shutter.
- **Phone** (390×844 and 390×664 with toolbars): one column, gap 16px. Preview first, then the shot strip, the toggle row and a horizontally scrolling card row (112px cards). The shutter or decision bar is sticky at the bottom.
- **Scene** (start, result): `position: fixed`, never scrolls. All geometry is in `--u`, the 1440×800 comp pixel scaled to the viewport. Laptop: lockup in the left 54% of the width, strip right of centre. Phone: strip in the upper half, lockup below from 54dvh.
- **Preview** keeps the frame aspect: as large as its box allows on laptops, capped by `--preview-max` on phones.

**The No Scroll Rule.** On laptops a flow screen never scrolls the page; the result scene keeps the lockup, the primary action and both links inside the viewport on every frame shape (`flow-themes.spec.ts`).

## Elevation & Depth

Depth is paper on a table: soft, warm, low shadows under physical objects, flat controls.

- **Flow card** (`0 18px 44px rgb(20 0 5 / 0.32)`; `paper` theme `0 10px 30px rgb(110 26 37 / 0.12)`): cream cards on the Noel field.
- **Scene button** (`--btn-sh`, e.g. `0 8px 22px rgb(30 0 5 / 0.3)`): the start and result primary.
- **Strip** (`0 1px 1px` contact plus a long theme-tinted drop): the print in the scene.
- **Decor** (`drop-shadow`, 6–14px blur, tinted to the field): bow, sprig, wreath, mistletoe, ribbon.

**The Flat Controls Rule.** Pills, tabs and picker cards have no shadow; selection is shown by tint and ring.

## Shapes

Rounded and soft: pills (fully round) for every action and toggle; 20px for picker cards, mats and the camera box; 24px for Noel flow cards (32px out of season); 12px for thumbnails and tabs. Physical objects keep their own silhouettes: the strip is square-cornered and tilted (−3° gift, +2.5° pine, +1.2° paper card), the paper card has a perforated stamp edge, the out-of-season gift tag has clipped top corners.

## Components

### Buttons
- **Primary:** fully round, `accent` fill with `accent-text`, 600 weight. One per screen.
- **Scene primary:** on start and result, `--btn` / `--btn-ink` with `--btn-sh` (cream on dark fields, wine on `paper`).
- **Secondary:** hairline outline pill (`text/30`), no fill; on the scene it takes the ink colour.
- **Link button:** underlined text with a trailing arrow, minimum 44px tall.
- **Focus:** 3px solid outline in the ink, 2px offset; on the scene it uses the field ink.

### Pills and chips
- **Style:** 40px tall, paper fill (paper-surface on phones), hairline border, body 0.875rem.
- **State:** checked or `aria-pressed` gives milky-rose fill and rosewood ring. A native checkbox or radio covers the whole pill (`input-cover`), so keyboard and screen readers work unchanged.

### Step bar
Four steps (Chọn khung, Chụp ảnh, Chỉnh ảnh, Lưu ảnh). Laptop: numbered 24px dots joined by short lines; the current dot is filled, done shows a check. Phone: "Bước n/4" plus four 3px bars. On the field everything takes the ink; the current dot takes `--btn`.

### Shutter
An 80px ring (112px on laptops, 72px when short) with a 2px ink border around an accent disc labelled "Chụp"; scales to 95% when pressed. Laptops show a Space key hint. After a shot it is replaced by a two-button Chụp lại / Chụp tiếp bar. In season each shot fires gold sparkles over the preview.

### Pickers with painted thumbnails
Three-column grid on laptops, a scrolling row on phones. Each card: 20px radius, paper-surface fill, 1px hairline ring, a painted thumbnail (square on laptops, 4:5 on phones) drawn lazily by the same Canvas painters as the output, an optional count badge, and a two-line label. Selected: milky-rose fill with a 1.5px accent ring. Options without a thumbnail fall back to text pills.

### Flow cards (Noel)
Cream card, no border, 24px radius, padding 20px on laptops and 8px on phones. The camera mat inside is transparent so the card shows through.

### Corner decor
One real-material image per flow screen: the satin bow on the stage card's top-left (`gift`, laptop only), the wreath (`paper`) or a slowly swaying mistletoe (`pine`) in the page's top-right. Decorative, `aria-hidden`, pointer-events off.

### Greeting lockup
Rule caps "Wishing you a", the script title, a second rule (date on result), then the action. On result the laptop shows a smaller greeting above the date; phones drop it.

## Do's and Don'ts

### Do:
- **Do** read colours from tokens and theme variables (`accent`, `rose-ring`, `--ink`, `--btn`), so a new screen follows the visit's theme.
- **Do** keep decor clear of the preview, every button, pill, radio label and range input; the e2e tests check overlap at 1440×800, 1366×650, 390×844 and 390×664.
- **Do** honour reduced motion: the scene stops all animation and shows static snow and glints, the corner sway, sleeve rise, countdown pop and flash stop, and the shutter sparkle is skipped. Pause ambient motion while the tab is hidden.
- **Do** keep content aspect ratios exact: the strip in the scene matches the frame's width-to-height ratio.

### Don't:
- **Don't** put decor, snow or images inside the camera preview; the camera stays clean.
- **Don't** show snow on capture or review; ambient motion belongs to the start and result scene.
- **Don't** mix themes on one visit or recolour a control with a raw theme hex.
- **Don't** use the script face, gold stars or decor on controls.
- **Don't** add a second filled primary button to a screen.
