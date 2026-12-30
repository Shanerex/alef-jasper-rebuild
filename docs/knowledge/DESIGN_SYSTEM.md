# DESIGN_SYSTEM.md

> Visual direction for the public site, from the ALEF / Jasper website design guide.
> `alef-jasper.css` is the source of truth for tokens and components. If this file disagrees with it, the stylesheet wins.
> The Payload admin keeps its own look.

Clear, light and factual: white and ivory pages, navy panels, gold used sparingly, real project photos.

## Colour

| Name | Hex | Use |
|------|-----|-----|
| Midnight navy | `#081F31` | Hero, footer, buttons on light sections |
| Deep blue | `#123548` | Secondary dark sections |
| Champagne gold | `#DBB877` | Buttons, labels and links on navy |
| Warm ivory | `#F5F2EB` | Section background |
| White | `#FFFFFF` | Navigation and content |
| Ink | `#0B2639` | Headings on light |
| Slate | `#263F4F` | Paragraphs on light |
| Muted slate | `#475F6A` | Captions, field borders |
| Petrol teal | `#1A4E62` | Text links on light, focus ring on light |
| Dark brass | `#805E29` | Uppercase labels on light |
| Blue mist | `#D5E0E4` | Paragraphs on navy |
| Stone | `#C9C9C1` | Decorative rules |

Never use gold text on white or ivory; use dark brass. Use the `--aj-*` variables, never raw hex.

## Type

- Headings: Baskerville Old Face, web fallback Libre Baskerville. Weight 400, sentence case.
- Body, nav, buttons: Segoe UI, web fallback Inter. 400 body, 600 links and buttons, 700 labels.

| Style | Size (px) | Line height |
|-------|-----------|-------------|
| Main title | 40–72 | 1.06 |
| Section title | 32–48 | 1.15 |
| Subheading | 24–32 | 1.20 |
| Body | 16–18 | 1.60 |
| Button | 15 | 1.40 |
| Caption | 14 | 1.50 |
| Label, uppercase, 0.14em spacing | 12 | 1.50 |

## Layout

- Content is at most 1200px wide on a 12-column grid. 16–32px gaps, 48–96px between sections.
- Three items per row. Below 1024px, two, and the hero stacks. Below 768px, one.
- Corners are 4px.

## Components

- **Wrapper:** `aj` on the site body. `aj-dark` on every dark panel, including the footer; `aj-ivory` on ivory sections.
- **Header:** white, both logos side by side, then Services, Projects, Our team, Offices and a navy "Request a quote" button.
  The stylesheet has no mobile menu, so the app provides an accessible one.
- **Hero:** navy copy on the left (46%), photo on the right (54%).
- **Buttons:** at least 48px high. Navy text on gold, white text on navy. Outline for the secondary action.
- **Links:** underlined teal on light, underlined gold on navy.
- **Focus:** 3px outline with a 4px gap. Never remove it.
- **Tables:** navy header row, inside `aj-table-wrap` so they scroll on small screens.

## Brand and images

- Keep both logos in their original colours, on white only.
- Full company names go in the footer.
- Use approved project photos, with credits. Label renderings as renderings.
- Staff portraits sit on white.

## Implementation notes

- Selectors such as `.aj p` and `.aj a` outrank a single class. In CSS modules, check that overrides take effect.
- Respect `prefers-reduced-motion`.
