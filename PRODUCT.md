# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Young Vietnamese women, friend groups and couples. They shoot at home or in a room, on a MacBook (webcam) or an iPhone (front camera), about equally. They want a photo strip that feels like the ones from the Korean-style self-photo booths popular in Vietnamese cities, to save and post to stories. Most arrive from a shared link, often opened inside Zalo, Messenger or Instagram.

## Product Purpose

A photobooth that runs in the browser: pick a frame and a backdrop, shoot a few photos with a countdown, adjust the look, then save or share the finished strip. Success means the strip looks good enough to post, and getting it takes no setup.

## Positioning

- Open a link and shoot. Nothing to install and no account.
- Photos never leave the device: capture, background replacement and composition all run locally.
- Frames and backdrops follow the style of Korean-style photo booth shops in Vietnam. Frame quality is the top priority.
- A seasonal Christmas pack (1 Dec to 6 Jan) with its own frames, backdrops and decor.

## Operating Context

- **Flow:** start → capture (frame, backdrop, colour preset, countdown) → review (retake a slot, change frame, colourway or text fields) → result (save, share, copy).
- **On laptops** (1440×800 and 1366×650) the capture screen must fit without page scroll.
- **On phones** (390×844) the camera preview and the shutter come first.
- **In in-app browsers the camera is often blocked,** so the photo-upload path must stay complete.

## Capabilities and Constraints

- Content is code-drawn (Canvas 2D painters) and discovered by folder: 19 frames (1 to 8 shots each) and 22 backdrops across a base pack and a seasonal pack. Thumbnails can be rendered at runtime with the same painters.
- One WebGL2 pipeline renders both preview and export. Without WebGL2 there is a basic colour-only mode, which has no smoothing and no virtual backdrops.
- MediaPipe person segmentation is self-hosted. Stickers and a holiday glow have shipped.
- UI copy is Vietnamese. Printed text on frames and the Noel greeting on the start and result scenes are English.
- The product name is undecided. The UI shows a working wordmark until the owner picks one.
- The repository is public. Committed files must not contain photos of real people, shop names, or personal context.

## Brand Commitments

- Name: "Photobooth" in docs; the UI wordmark is a placeholder until the owner picks one. The default caption printed on frames is "selfmade booth".
- Voice: Vietnamese, addresses the user as "bạn", plain verbs ("Chụp", "Lưu ảnh", "Chụp lại"), no hype.

## Evidence on Hand

- Code-drawn frames and backdrops live in `src/content/`, and the `/debug` gallery renders all of them.
- There are no real user photos, testimonials or usage numbers. Do not invent any. Sample photos in mockups must be illustrated or abstract, never a real person.

## Product Principles

1. The strip is the product. Every screen exists to make a strip worth posting.
2. Choosing is visual. People pick frames and backdrops by how they look, not by name.
3. Zero friction: a link, a tap, a countdown.
4. Private by construction: nothing is uploaded.
5. Works where the link is opened, including in-app browsers and older phones, when that costs little.

## Accessibility & Inclusion

- Laptop shooting must work with the keyboard alone (Space to shoot).
- Text contrast must meet WCAG AA.
- Honour reduced motion.
- Vietnamese diacritics must render correctly in every UI font.
