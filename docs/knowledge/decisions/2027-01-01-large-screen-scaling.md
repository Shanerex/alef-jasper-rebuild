tags: [design, css, responsive, accessibility]
From 1600px wide, content grows past the 1200px cap to 1600px at 1920px, three cards per row; above that the page scales in proportion (`web/src/styles/site.css`, ALEF-016).
Why: the team presents projects to clients on TV-size screens, where the cap left over a third of the width empty. Chosen by the human.
Accepted limits on an unscaled 4K screen: full-width photos look soft (originals are at most 1600px wide) and browser zoom enlarges text less.
