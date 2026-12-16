# Missing inputs before launch

The site builds, runs and passes its checks without these. It hides whatever is missing instead of
showing placeholders. The items marked **blocking** must be settled before the link is sent to
prospects.

## Contact and address

| Input | Where | Status | Effect |
| --- | --- | --- | --- |
| Shubham's WhatsApp and email | `src/site.config.js` → `people[0]` | **Set**: +91 87430 25203, shubhamm18.work@gmail.com | "Send to Shubham on WhatsApp" button, direct links in Contact |
| Anshul's WhatsApp and email | `people[1]` | **Set**: +91 98685 95497, anshulrajput338@gmail.com | "Send to Anshul on WhatsApp" button, direct links in Contact |
| Shared studio inbox (optional) | `contact.whatsapp`, `contact.email` | Empty | Not needed; briefs go to both of you. |
| **Public site address** | `siteUrl` | **Missing, blocking for link previews** | WhatsApp needs an absolute image URL. Without it, a shared link may show no preview image. Set it, then `npm run build`. |

Both numbers and emails are published in the page's HTML once deployed, as requested. Anyone who
opens the site can read them, and automated scrapers may collect them.

## People

| Input | Status | Effect while missing |
| --- | --- | --- |
| `shubham.webp`, `anshul.webp` (4:5, ideally 1600 × 2000 px, each person's own photo with consent) | Not supplied | The S / A typographic diptych is shown. No AI faces are used. |
| Roles | Set to "Web developer" for both, from the brief | Change in `people[].role` if you want something more specific. |
| Short bios | Empty | Not shown. |
| Personal links (GitHub, LinkedIn…) | Empty | Not shown. The demos are hosted under the GitHub account `shubhammgits`, but we did not link it as a personal profile without confirming whose it is. |

## Permissions from the businesses (**blocking for a public launch**)

The case studies name seven businesses and show screenshots of the concept demos built for them.
No permission records were supplied. Before launch, confirm with each business that we may show
its name and the screenshots, and that the status label is right:

| Project | Shown as | Needs |
| --- | --- | --- |
| Dynatella Enterprises, Lusaka | Lead case study, screenshots, 6 s recording, miniature | Permission to name and show. Status stays "Concept demo" unless they confirm the site was commissioned or launched. |
| Romano Furniture, Harare | Case study, screenshots, message format | Same. |
| CellGenius Zimbabwe, Harare | Case study, screenshots, miniature | Same. |
| Sai Hi-Tech Nursery Garden, Krishnagiri | Index | Same. |
| Isuru Furniture, Moratuwa | Index | Same. |
| DMJ Creative Kitchens, Zambia | Index | Same. |
| GrakX Cloths, Noida | Index | Same. |

What we already did to limit risk: client logos (navigation bars), client phone numbers, floating
WhatsApp/call buttons, the host's badge and any photo we could not trace (the nursery's garden
photo, Romano's product photos) are kept out of every capture. Each case says plainly that it is a
concept demo and that a business name is not an endorsement. To remove a business entirely, set
`visible: false` for it in `site.config.js`; to anonymise one, edit its names in `src/index.html` and
re-run `npm run capture` with crops that exclude its name.

## Projects not included

| Project | Why |
| --- | --- |
| cricket-kits (SportsJerseyWala) | No public URL was given and the local reference folder was not reachable from this session (the laptop does not share folders with cloud sessions). CellGenius was featured instead, as the brief allows. Add it once its link is checked. |
| Northeast travel planner | Not built yet. Add it only once it is built and checked. |

## Feedback

There is no approved feedback. The Dynatella reaction to the demo ("Oh wow", then "How much for full
website") is private context and is not in any file. When a client agrees in writing to be quoted,
add them with `private/feedback-editor.html`.

## Not available in this session

- The local reference folder `C:/Users/…/website prompt/` (and `dynatella-flooring/src.html`): the
  laptop was listed but does not offer folders to cloud sessions. Every project was verified on its
  public URL instead.
- The *UI UX Pro Max*, *Anti-Slop* and *21st* tools were not installed here. The design was planned
  and reviewed with the frontend-design guidance available in this session, against the brief's own
  avoid-list (neon, code backgrounds, glowing orbs, skill bars, fake terminals, card grids, generic
  slogans).
