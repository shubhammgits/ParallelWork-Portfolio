# Parallel Work: portfolio

The portfolio of Shubham and Anshul, two freelance web developers working as **Parallel Work**
(a working name, editable in one place). It is one static page: HTML, CSS, a little JavaScript,
and SVG. There is no framework, no tracking and no server code.

The first screen is a working example. A customer changes the width of a desk; the fold down the
middle opens and shows the exact enquiry the business owner would receive, with the same width
and units. On a phone, one tap switches between the two sides. Below that are three case studies,
a compact index of smaller demos, a before/after you can drag, and the two of us: as you scroll
through About, two 3D figures walk in from either side, shake hands on the page's fold and walk on
together. Then what we build, how we work, and a brief generator that writes a WhatsApp message to
either of us.

## Design rationale

Two directions were sketched before building:

- **A. Contact sheet (chosen).** A dark photographic proof sheet: real screenshots laid out as frames
  with crop marks and frame numbers, a few grease-pencil notes, and one accent, *non-photo blue*,
  the colour editors use for proof marks. The accent is used only for measurements, proof marks,
  focus and the main button. Full colour appears only inside the work. The seam between customer and
  owner in the hero carries on down the page as the margin rule of every case study, so the
  studio's signature (two people, two sides of one screen) is also the layout.
- **B. Workshop drawing set.** Each case as a numbered technical drawing sheet with title blocks.
  Rejected: it drifts towards the blueprint look the brief warns against, and it makes the work read
  as engineering instead of a business talking to its customers.

Type: **Newsreader** (display optical size) for questions and statements, **Schibsted Grotesk** for
everything you operate, **Just Another Hand** for a few editorial notes. Motion only answers something
the visitor does (the desk redraws, the fold opens, a frame unmasks once, a loupe follows the mouse,
the two figures move only while you scroll) and always comes to rest. With reduced motion it is all
off, and the handshake is a single still frame.

**The handshake scene.** Two original figures built from simple shapes in three.js (no downloaded
models, no faces, so nothing claims to be a likeness). A blue measuring line between their hands
counts down in millimetres, the site's language for measurements, until "0 mm apart". On wide screens
their hands meet exactly on the page's margin rule, the same fold that splits the hero. The 3D code
(135 KB compressed) loads only when a visitor gets near About, and nothing renders while the page is
still.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:5173/ . (Opening `src/index.html` straight from disk also shows the page,
but browsers block the JavaScript modules on `file://`; use the dev server to try the interactions.)

## Edit the content

| What | Where |
| --- | --- |
| Studio name, site address, people (names, roles, WhatsApp numbers, emails, bios, links, portraits), which projects show and their status | `src/site.config.js` (the one file to edit) |
| Approved client feedback (empty on purpose) | `src/content/feedback.js` |
| Drafting and previewing feedback privately | `private/feedback-editor.html` (never deployed) |
| Portrait photos and the crop guide | `src/portraits/` (see the README there) |
| Page copy, case studies, services | `src/index.html` |
| Colours, type, spacing | top of `src/css/site.css` |
| The handshake scene (figures, colours, timing) | `scene/meet.js`, bundled by `npm run build` |

Rules the code enforces:

- Each person with a WhatsApp number gets a "Send to … on WhatsApp" button; all configured emails
  share one "Email it" link. A value left empty hides its button. With no contacts at all, the brief
  offers only **Copy brief** and tells the visitor to paste it into the chat where they found our link.
- The brief never asks for, stores or uses the visitor's phone number. The only numbers it can open
  are ours, from `site.config.js`.
- A project's status can only be `Concept demo`, `Commissioned` or `Launched`. Leave it as
  `Concept demo` until the business confirms in writing.
- Feedback shows only if `permissionToPublish` is exactly `true`. The build copies only those entries.
  While there are none, the page shows "Try the work" instead.

## Build and deploy

```bash
npm run build
```

This writes `dist/`, the deployable site. It bundles the handshake scene (`scene/meet.js` plus the
parts of three.js it uses) into `src/js/meet.bundle.js`, applies `site.config.js` to the HTML (so the page is
complete without JavaScript and the link preview has the right title), copies only approved feedback,
leaves out `private/`, `docs/`, `scripts/` and the portrait guides, and fails if it finds placeholder
text, analytics or a client phone number. All paths are relative, so `dist/` works at a domain root or
in a subfolder.

**GitHub Pages (project site, e.g. `https://name.github.io/ParallelWork-Portfolio/`):** commit the
contents of `dist/` to the repository branch or `/docs` folder that Pages serves, then set
`siteUrl` in `site.config.js` to that address and build again so the preview image URL is absolute.

**Vercel:** import the GitHub repository. `vercel.json` already sets the build command (`npm run build`) and the output folder (`dist`); no framework preset is needed. Then set `siteUrl` to the Vercel address and push again.

**Netlify:** either drag the `dist/` folder onto app.netlify.com/drop, or connect the repository;
`netlify.toml` already says to run `npm run build` and publish `dist/`.

To preview the built site under a subfolder exactly as GitHub Pages serves it:

```bash
BASE_PATH=/ParallelWork-Portfolio/ npm run preview
```

(On Windows PowerShell, use `$env:BASE_PATH="/ParallelWork-Portfolio/"; npm run preview`.)

## Tests

```bash
npm test
```

Runs 143 browser checks on the built site, served under `/ParallelWork-Portfolio/`: four screen widths,
the desk by buttons, keyboard, mouse and touch, units, the miniatures, the handshake scene on desktop
and phone, the brief and its decoded WhatsApp links to both of us, keyboard-only use, reduced motion,
no JavaScript, feedback rules, live links, Back navigation and a throttled phone. `npm test -- --offline` skips the live links. Results go to
`docs/test-results.json` and screenshots to `docs/test-screens/`. See `docs/TEST-REPORT.md`.

## Update the screenshots

```bash
npm run capture
```

```bash
node scripts/process-assets.mjs
```

```bash
npm run og
```

`capture` opens each live demo, waits for its loader, hides client contact buttons, host badges and
the navigation bar (client logos), and saves raw captures to `.capture/`. The trowel clip is cut with
ffmpeg (command in `docs/ASSETS.md`). `process-assets` crops and compresses into `src/assets/work/`.
`og` photographs the hero after pressing "Try the desk" and saves the link preview image.

## Project layout

```
src/                 editable source; open with npm run dev
  index.html         the page (static first frames of the drawings are written in by the build)
  site.config.js     the one configuration file
  content/feedback.js
  css/site.css
  js/                app, desk, floor plan, solar list, compare, brief, motion, config binding,
                     meet.bundle.js (generated from scene/meet.js; do not edit)
  assets/            fonts (with licences), work screenshots, video, brand mark, og.jpg
  portraits/         crop guide and instructions (not deployed)
scene/meet.js        source of the 3D handshake scene
dist/                deployable output (npm run build)
private/             feedback editor and template (never deployed)
scripts/             build, dev server, prerender, capture, process-assets, og, test
docs/                missing inputs, asset sources, test report, test screenshots
```

## Read before launch

See **docs/MISSING-INPUTS.md**. In short: both of our WhatsApp numbers and emails are set and appear
publicly on the page. Still missing: the site address (for the link preview), portraits, and
permission from the seven businesses to show their names and screenshots.
