/*
  Parallel Work: the one file to edit.

  Everything a non-developer is likely to change lives here: the studio name, our contact
  details, the two people, and which projects are shown. Save the file and reload the page.
  Run `npm run build` before deploying so the static HTML, link preview and page title match.

  Rules this file is built around:
  - Contact links appear only when a value is filled in. Empty = the button is not shown.
    Each person's WhatsApp and email (under people) get their own buttons.
  - A project's status can only be "Concept demo", "Commissioned" or "Launched".
    Leave it as "Concept demo" until the business has confirmed in writing.
  - Never put a client's or a prospect's phone number in this file.
*/
window.SITE = {
  studio: {
    name: 'Parallel Work',        // working name, shown in the header, hero credit, brief and footer
    people: 'Shubham & Anshul',     // shown after the name in the credit line
  },

  // The public address of the deployed site, ending in a slash, for example
  // 'https://your-name.github.io/ParallelWork-Portfolio/'. WhatsApp and other apps need it
  // to show the link preview image. Leave empty until you know it.
  siteUrl: '',

  // Optional shared studio inbox. Leave empty: briefs go to the people below,
  // each of whom has their own WhatsApp number and email.
  contact: {
    whatsapp: '',
    email: '',
  },

  people: [
    {
      id: 'shubham',
      name: 'Shubham',
      role: 'Web developer',
      bio: '',                       // optional, one or two sentences
      // Portrait: put shubham.webp in src/portraits/ (4:5, ideally 1600 × 2000 px),
      // then set portrait: 'portraits/shubham.webp'. Empty = the typographic S is shown.
      portrait: '',
      portraitPosition: '50% 35%',   // which part of the photo stays in frame when cropped
      // Contact: WhatsApp in international format (spaces are fine, they are removed in links).
      // Leave a value empty to hide that button.
      whatsapp: '+91 87430 25203',
      email: 'shubhamm18.work@gmail.com',
      links: [
        // { label: 'GitHub', url: 'https://github.com/…' },
      ],
    },
    {
      id: 'anshul',
      name: 'Anshul',
      role: 'Web developer',
      bio: '',
      portrait: '',                  // 'portraits/anshul.webp'
      portraitPosition: '50% 35%',
      whatsapp: '+91 98685 95497',
      email: 'anshulrajput338@gmail.com',
      links: [],
    },
  ],

  // visible: false removes the project everywhere on the page.
  // url: only public, checked addresses. Empty = no "Open the demo" link is shown.
  projects: {
    dynatella:  { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/Dyntella-/' },
    romano:     { visible: true, status: 'Concept demo', url: 'https://romanowebpage.netlify.app/' },
    cellgenius: { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/cellgenius/' },
    nursery:    { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/sai-hi-tech-nursery/' },
    isuru:      { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/isuru-furniture/' },
    dmj:        { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/DMJ-Creative-Kitchens/' },
    grakx:      { visible: true, status: 'Concept demo', url: 'https://shubhammgits.github.io/grakx-clothing/' },
  },
};
