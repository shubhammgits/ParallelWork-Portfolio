/*
  Public client feedback. Empty on purpose.

  Add an entry ONLY when the person has said, in writing, that we may publish these exact words
  with their name. Draft and preview entries in private/feedback-editor.html (never deployed),
  then paste the exported entry here.

  Each entry:
  {
    quote: 'Their exact words, unedited.',
    person: 'Full name as they want it shown',
    business: 'Business name',
    project: 'What we built for them',
    context: 'When or where they said it, e.g. "Email after launch, March 2027"',
    permissionToPublish: true,          // must be exactly true, or the entry is ignored
    publicLink: ''                      // optional: an approved public link, e.g. their live site
  }

  While this list has no approved entries, the page shows "Try the work" instead.
  `npm run build` copies only entries with permissionToPublish === true into dist/.
*/
window.FEEDBACK = [];
