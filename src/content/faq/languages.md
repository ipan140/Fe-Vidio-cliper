---
key: languages
question: Can I add a third language?
order: 1
---

Yes. The route map and copy modules are keyed by locale, so adding one means
adding a locale to the list, a `copy.<locale>.ts` file, and the matching
markdown pairs. The build catches a missing file or drifted field for those.
It won't catch everything, though — `otherLocale()` and the locale switch
are built for exactly two languages, and stay silently wrong for a third
until you redesign them; see the README's "Adding a third language" section
before you start.
