# Asset sources and licences

## Screenshots and recording (`src/assets/work/`)

All captured on 16 December 2026 by `scripts/capture.mjs` from the public concept demos built by
Shubham and Anshul, at 2× density, after each page's loader finished. Crops are defined in
`scripts/process-assets.mjs`.

Before every capture the script hid, on the live page only: fixed navigation bars (client logos),
floating WhatsApp and call buttons, the Netlify badge and custom cursors (except the trowel cursor,
which is the feature being shown). Crops then exclude client phone numbers (the Dynatella quotation
footer) and photos whose source we could not confirm (the nursery's garden photo, Romano's catalogue
photos).

| File | Source page | What it shows |
| --- | --- | --- |
| dynatella-trowel.webp | https://shubhammgits.github.io/Dyntella-/ (desktop) | Hero part-trowelled by a scripted mouse |
| dynatella-trowel.mp4 + -poster.webp | same, 1280 × 720 recording | 6 s of the intro trowel; cropped below the nav; no audio |
| dynatella-hero-m.webp | same (390 px phone) | Hero on a phone |
| dynatella-plan.webp | same (desktop) | Floor plan panel |
| dynatella-plan-m.webp | same (phone) | Total area and room list |
| dynatella-quote.webp | same (desktop) | Quotation request sheet, cropped above the phone number |
| romano-designer.webp | https://romanowebpage.netlify.app/ (desktop) | Desk designer |
| romano-designer-m.webp | same (phone) | Sliders and finishes |
| cellgenius-hero.webp | https://shubhammgits.github.io/cellgenius/ (desktop) | Night opening |
| cellgenius-planner.webp | same (desktop) | Planner with appliances ticked by the script |
| cellgenius-planner-m.webp | same (phone) | Planner with a fridge ticked |
| nursery-shades.webp | https://shubhammgits.github.io/sai-hi-tech-nursery/ | Shade swatches (photo cropped out) |
| isuru-width.webp | https://shubhammgits.github.io/isuru-furniture/ | Width section (illustration) |
| dmj-planner.webp | https://shubhammgits.github.io/DMJ-Creative-Kitchens/ | Kitchen planner |
| grakx-tool.webp | https://shubhammgits.github.io/grakx-clothing/ | Tee designer |

The trowel clip was cut with:

```bash
ffmpeg -ss 2.2 -t 6.2 -i <recording.webm> -vf "crop=1280:672:0:48,scale=960:-2,format=yuv420p" -an -c:v libx264 -preset slow -crf 27 -movflags +faststart trowel.mp4
```

Romano's page loads GSAP, Lenis and three.js from cdn.jsdelivr.net, which this session could not
reach. For capture only, the same npm package versions (gsap 3.12.5, lenis 1.1.18, three 0.160.0)
were served locally in their place (`CAPTURE_CDN_DIR`), so the page rendered as published.

## Original artwork (made for this site)

- Desk line drawing, floor plan miniature, solar list miniature, before/after fold: SVG and HTML
  written for this site (`src/js/desk-geometry.js`, `fp-geometry.js`, `floorplan.js`, `solar.js`,
  `compare.js`). The miniatures borrow each demo's colours and sample data (Dynatella's 5 × 4 m room
  example, CellGenius's typical wattages, Romano's message format), not its code.
- Handshake scene (`scene/meet.js` → `src/js/meet.bundle.js`): two figures modelled in code from
  spheres and capsules, posed with a small two-bone arm solver and a walk cycle written for this
  site. No downloaded models, motion capture or faces. Rendered with three.js r187 (MIT licence,
  © 2010–2026 three.js authors; notice kept at the end of the bundle).
- mark, favicon, touch icon: `src/assets/brand/`.
- S / A typographic portraits: CSS and type, no images.
- Link preview `src/assets/og.jpg`: a screenshot of this page's hero, made by `scripts/og.mjs`.

## Fonts (`src/assets/fonts/`, subset to Latin)

| Font | Licence | Source |
| --- | --- | --- |
| Newsreader (Production Type) | SIL Open Font License 1.1 | npm `@fontsource-variable/newsreader`, instanced to opsz 36–72, wght 300–500 |
| Schibsted Grotesk | SIL Open Font License 1.1 | npm `@fontsource-variable/schibsted-grotesk` |
| Just Another Hand | Apache License 2.0 | npm `@fontsource/just-another-hand` |

Licence texts are next to the font files.
