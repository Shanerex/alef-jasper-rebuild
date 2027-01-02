tags: [design, css, photos, performance]
The glow on navy areas is a blurred copy of the page's own photo and never a decorative gradient; no photo means no glow (ALEF-019).
The home project list switches photo and glow with CSS `:has()`, one pair per list item. Rejected: a client component (invariant 11) and `nth-child` rules (they break at some number of projects).
If a page misses its speed budget, cut in this order: index light, project light, phone hero photo size. The third was needed, because removing the project light did not change LCP.
