tags: [css, images, performance]
A `loading="lazy"` photo that is clipped away completely is never fetched, so showing it later gives an empty box first.
Leave a 1px sliver visible (see `web/src/components/site/project-index.module.css`) and the browser loads it when it comes near the screen.
