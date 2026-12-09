---
version: 1
slug: "src-screens-capture-screen-tsx"
primary_target: "src/screens/capture-screen.tsx"
related_targets: ["src/screens/start-screen.tsx","src/screens/review-screen.tsx","src/screens/result-screen.tsx"]
---

# Capture screen

Scope: the capture screen (choose frame, backdrop and colour, then shoot). Visitor mode: Operate. The same world then carries the start, review and result screens.

Audience and job: see the brief in PRODUCT.md. The job here is to pick a frame by its picture, see yourself inside it, and shoot 1 to 8 photos with a countdown, by mouse, Space or touch.

Constraints:
- Laptops at 1440×800 and 1366×650 have no page scroll.
- Phone at 390×844.
- The camera may be blocked, so the photo-upload path stays.
- Vietnamese UI copy.
- The seasonal pack (1 Dec to 6 Jan) leads the frame list.

Chosen direction: "Korean booth kiosk", plus the strip-in-progress taken from the hand-tinted studio card.

Memorable moment: you see yourself already inside the frame you picked, while the real strip beside you fills shot by shot.

## Direction contract

THESIS: The screen is the touchscreen of a Korean self-photo booth: white, quiet, rounded, with big friendly type. The only colour on it is the frame you picked, the backdrop and your own face. It refuses the settings-page sidebar of text chips and the pastel-pink web photobooth.

OWN-WORLD:
- **Colour:**
  - white ground #FFFFFF;
  - warm-grey kiosk panels #F2F2EF and hairlines #E4E4DF;
  - ink #18181B and muted ink #6B6B70;
  - one cherry #E8365D, only for live or selected marks.
- **Type:** Lexend, 400 to 700, self-hosted, with strong size steps.
- **Shapes:**
  - kiosk panel radius 32, cards 20, pills fully round;
  - selection is a 3 px ink ring plus a cherry dot;
  - the shutter is a black disc with a white gap and an ink outer ring.
- **Never:** gradients, glass, emoji, or kicker labels.
- **Copy:** every visible line helps the user act or recover; no lines that explain the app or how it works.

STORY: The visitor sees herself large, already inside the chosen frame's paper. She switches frames by their pictures and the live view changes at once. She presses the big shutter or Space, a huge countdown numeral runs, and the strip beside her fills with the real frame drawing. After the last shot she moves on to Chỉnh.

FIRST VIEWPORT (laptop): a 64 px top bar holds the wordmark, and the step pills "1 Khung, 2 Chụp, 3 Chỉnh, 4 Lưu". On the left, about 62% of the width, is the kiosk panel:
- a strip column about 150 px wide, holding the real frame drawn with the shots taken so far, the live slot ringed in cherry;
- the live camera at the current slot's aspect, inside a mat of the frame's paper colour;
- pills "Ảnh 2/4" and "Hẹn giờ 3s";
- the countdown numeral, centred.

On the right, about 38%, is the picker:
- the heading "Chọn khung" with a count line;
- segmented tabs Khung / Phông / Màu ảnh;
- a 3-column grid of painted thumbnail cards that scrolls inside the panel, at least 2 full rows visible at 1366×650;
- the large black shutter at the bottom, with a small Space key cap.

Phone: the camera in its mat on top, a row of slot thumbnails, the tabs with a horizontal thumbnail row, and the shutter at the bottom.

FORM: Korean booth kiosk. In round 0 it was ranked 1 of 7 grounded candidates (pick card), merged with the strip from candidate 7. seed:706c37cb6ab83c11

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Keep or retake (phase 19)

After each camera shot the camera area freezes on that photo, drawn through the same pipeline as the strip. Two pills take the shutter's place: "Chụp lại" (light secondary) and "Chụp tiếp" (dark primary, focused; "Xong" on the last slot). Nothing advances on its own. Space/Enter = Chụp tiếp, R = Chụp lại. The buttons carry no helper text. On phones the row sticks to the bottom of the screen. Replaced photos are kept as JPEGs; the result screen's "Tải N ảnh đã chụp" saves every photo, kept and replaced.

## Unresolved
- Whether the frame pick becomes its own step before shooting. For now step pill 1 is highlighted until the first shot starts.
- Start, review and result screens follow in later phases, in this world.
