# Test report

Last run on 16 December 2026 in a Linux cloud container, with **Chromium only** (Playwright's bundled
Chromium, desktop and phone emulation). Everything below says whether it actually ran.

## 1. Automated suite: ran, 143 passed, 0 failed

`npm run build && npm test` against `dist/`, served under the subfolder `/ParallelWork-Portfolio/` exactly
as GitHub Pages would, with text gzip-compressed like a real host. Raw results:
`docs/test-results.json`. Screenshots: `docs/test-screens/`.

| Group | Checks | What was exercised |
| --- | --- | --- |
| Viewports 360, 390, 768, 1440 | 40 | Header links visible; headline, credit and both hero buttons on the first screen; page exactly screen-wide at first load and after scrolling everything in; nothing pushed off-screen or clipped; all 14 images load; no console errors; no 404s under the subfolder; no request to any other host |
| Desk, desktop | 14 | Starts at 1600 mm in both views; owner side starts folded; + button, arrow key, End key, − disabled at limits; cm and inches change in both views (240 cm, 94.5 in); dragging the handle; Try the desk; fold toggle with `aria-expanded`; live-region announcement; no outside request |
| Desk, phone with touch | 4 | One tap switches views; Try the desk animates then shows the owner view at 1900 mm; a real touch drag (DevTools touch events) changes the width |
| Miniatures | 17 | Code not loaded with the first screen; floor plan 4 × 3 m = 12.00 m² → “Make it 5 × 3 m” → 15.00 m² in the plan and the request; request keeps “Not in the request” for price; steppers; corner drag; solar list 310 W → kettle → 2.31 kW with heavy-load note; quantities; trowel video loads only on tap, muted, with controls, and plays; loupe on hover; before/after buttons and arrow keys |
| Handshake scene, desktop and phone | 18 | 3D code not loaded with the first screen and fetched near About; the canvas really draws (pixel spread checked); scrolling plays approach → reach → shake → release → walk on in that order and reverses when scrolling back; the blue measurement counts down (4694 → 1383 → 81 mm on desktop); “0 mm apart” shows only during the handshake; names come from the config; no console errors |
| Brief | 14 | Empty submit shows errors and focuses the field; brief contains business, question and detail; one WhatsApp button for each of us (“Send to Shubham…”, “Send to Anshul…”) pointing only at 918743025203 and 919868595497; the **decoded** text equals the brief exactly for both, and edits update both; “Email it to us both” goes to both addresses with the brief as body; Copy brief puts the exact text on the clipboard; the direct contact list shows both of us; with every contact removed from the config only Copy brief remains; a number typed by the visitor never becomes a link; no request left the machine |
| Keyboard only | 6 | First Tab is “Skip to our work”; Tab reaches nav, −, slider, +, units, fold toggle, Try the desk, See our work; every focused control shows a focus ring; Enter on Try the desk works; skip link works; the brief can be completed with the keyboard alone |
| Reduced motion | 6 | No scroll animation layer, no draw-in, owner message not folded, width changes instantly, frames visible without masks, handshake shown as one still frame without scroll-pinning |
| JavaScript off | 2 | Headline, desk drawing, owner message (1600 mm), floor plan first frame and both before/after sides are present |
| Feedback | 3 | Public default shows “Try the work” and no quotes; no stars or ratings; with one approved and one unapproved test entry, only the approved one renders |
| Links and Back | 11 | 4 in-page anchors resolve; all 7 live demo links return HTTP 200 with the expected page titles (opened in the browser); every `wa.me` and `mailto:` link on the page is one of our four (never opened); “See our work” then Back returns to the top; opening a demo then Back returns to the portfolio |
| Slow phone | 3 | 400 ms latency, 1.6 Mbps, CPU 4× slower: first contentful paint 1.6 s; the opening needs 223 KB (HTML, CSS, JS, fonts) before images, unchanged by the 3D scene, which loads later; the desk works |
| Build output | 5 | No `private/`, no portrait guides, feedback file empty or approved-only, all paths relative, the private “Oh wow” reply appears nowhere |

The build itself also fails on placeholder text, analytics code or any of the three client phone
numbers seen in the demos; it passed.

The decoded WhatsApp links from the run, one per person, are in `docs/whatsapp-decoded-sample.txt`.
They were produced by reading the links, never by opening them. No message was sent to either number.

## 2. Checks run by hand in this session

- **Visual review of screenshots** at 360, 375, 390, 768 and 1440 px, first screen and full page,
  plus the open fold, the floor plan at 15 m², the brief, the diptych and the before/after on a phone.
  `docs/preview/` holds six of them.
- **Audit script:** text contrast against its real background (no pair under 4.5:1, or 3:1 for large
  text), heading order (no skipped levels), alt text on every image, a label on every field, line
  length, cumulative layout shift 0.0017.
- **Config edge cases** (jsdom): renaming the studio updates every mention and the title; a hidden
  project is removed; an unknown status (“Award winner”) falls back to “Concept demo”; an empty URL
  removes the demo link; a portrait path inserts the photo; a `javascript:` link is dropped.
- **Private feedback editor:** empty save is refused with a message; export includes only the entry
  marked “permission given”.

### Problems found during testing and fixed

1. Contact-sheet frames never appeared: Chromium treats an element hidden by its own `clip-path` as
   off-screen, so the reveal never fired. Replaced with an ink mask that slides away.
2. Tabular figures widened commas and full stops in prose (“Furniture , I’d…”, “15 . 00”). Limited.
3. The margin rule broke between sections; spacing moved inside the grid so the hero's seam runs on.
4. At 360 × 740 both hero buttons sat at the bottom edge; on phones they now follow the credit.
5. Before the before/after script loaded, its two-column fallback made phones 415 px wide, so the
   page opened zoomed out. Now one column on phones, with a first-load width check added to the suite.
6. The before/after knob reached 2 px past the screen at the edge position; it is now kept inside.
7. The folded owner page overlapped its caption; the “same number” note overlapped the text below;
   the brief scrolled under the sticky header; the pencil ring was clipped on phones. All fixed.
8. Handshake scene: on phones the before/after box above it shrinks once its script loads, which
   moved the scene; harmless for visitors (it happens off-screen) but it misled the first capture
   script, so the tests now re-measure before each step. The scene's labels sit off-stage while the
   figures are off-screen; the stage clips them, and the clipping check now understands that.

## 3. Not run, and why

| Not run | Why | What to do |
| --- | --- | --- |
| Safari / WebKit and Firefox | Only Chromium is installed here | Open the deployed link on an iPhone (Safari) and in Firefox once. Watch the fold animation, the range slider styling and the `:has()` focus ring on the before/after knob. |
| Real phones and the WhatsApp in-app browser | No device attached | Send yourself the deployed link in WhatsApp and open it on Android and iPhone. |
| WhatsApp link preview card | Needs a public address (`siteUrl`) | Deploy, set `siteUrl`, rebuild, then paste the link into a chat with yourself. |
| Sending a WhatsApp message or email | Deliberately never done: the brief was only decoded | Configure our number, then send one brief to ourselves. |
| Screen readers (VoiceOver, TalkBack, NVDA) | No assistive technology here | Labels, live regions and roles were checked in code and by keyboard tests only. The handshake scene is described by one `role="img"` label. |
| 3D scene on a real GPU and on a low-end phone | Headless Chromium draws WebGL in software (SwiftShader) | Scroll through About on an older Android phone; if it stutters, lower `setPixelRatio` in `scene/meet.js`. |
| Live deploy to GitHub Pages or Netlify | You asked us not to publish | The subfolder setup was simulated locally. |
| Lighthouse | Not installed | Optional; the slow-phone measurements above cover the main risk. |
