# Awareness

Running record of changes in this repository, so later work stays coherent beyond the instructions themselves.

Record each change here: what changed, where, and why it matters for future work. Keep entries short. Use the ADR files in `DOCS/ADR/` for significant decisions and link to them.

## Log

<!-- Newest entries first. Format: ### YYYY-MM-DD - Short title -->

### 2026-12-04 - One continuous gradient for families, console and KPIs
- `.gflow` (in `index.html`, styled in `hero.css`) wraps `.fam`, `.pty` and `.kpis`; it owns the only background: white at the top, blue, darkest (#030826) around the console and the KPI heading, then lighter and white again at the bottom, ready for a white next section. Those three sections (and `.pty-stage`) must stay `background: none`. The console dots (`.pty-dots`) are invisible at rest and fade in only as the console grows (opacity follows `--q`), so they do not muddy the gradient. Do not add per-section gradients, glows or fades. The top of `.gflow` is deliberately long (white to #1f6bff over ~640px) and `.fam` heading, kicker and lead use dark ink (#030826) because they sit on that light part; the family and product cards are dark glass so their white text reads. Keep the gradient stops spaced apart, a close pair shows up as a hard edge. The KPI band's entry and exit are px-based from the bottom of `.gflow` (it starts easing out of navy about 1300px before the end and fades to white over the last ~490px), so `.kpis` has large top and bottom padding to give those stops room; its note text is dark ink because it sits on the light part of the fade. In dark theme the next section is still #00004C until it is made white.
- The `.ship` headline is back to "Ship more. Page less." ("Page less." highlighted) because "Cross-border traffic stays on our network" now lives only in the console section. This supersedes the earlier ship-headline note.

### 2026-12-04 - Console section blended with the families section
- `.pty` (console) now carries the cross-border text: tag, "Cross-border traffic stays on our network", the round-trip lead and the matrix / looking-glass buttons. The KPI band header is now "AS7195 in numbers" and no longer repeats that text. The partner-name row inside `.pty` was removed (logos live in the hero).
- Seam rule: `.fam` ends in #0b26c9 and `.pty` starts in #0b26c9, fading to #030826 where `.kpis` starts. Keep those three colours in sync. The KPI band mirrors the families section (navy at the top, #0b26c9 at the bottom, dots under the bottom glow); `.kpis::after` fades the band into the next section's colour (`--kpi-next`: white in light theme, #00004C in dark); console dots fade out at the bottom so nothing stops abruptly at the seam. The global `section { padding }` rule must be zeroed on full-bleed sections (`.pty` has `padding: 0`), otherwise it shows as a dark band.
- `.pty-stage` is now `top: 0; height: 100svh` (it slides under the header). Known repeat: the `.ship` headline is also "Cross-border traffic stays on our network".

### 2026-12-04 - Footer restructured (Prism footer order)
- All pages: `footer.css` (imported from the top of `style.css`) lays out brand + socials on the left, four link columns on the right and a single bottom row. LinkedIn/X are moved into square buttons by a script at the end of `app.js`; do not duplicate them in the bottom row markup. Footer keeps the midnight background. `footer.css` is `@import`ed before the rest of `style.css`, so prefix its selectors with `.site-footer` or they lose the cascade. Products shows in two sub-columns on wide screens. See `DOCS/ADR/0005-footer-structure.md`.

### 2026-12-04 - Customer logos moved into the hero (Parity logo row)
- The "Trusted by operators and content platforms" logos left the Customers section and now sit in `.hly-logos` inside `.hly-in` right under the ISO/CAIDA proof links: one row, space-between, 74.4vw wide, forced to white (`filter: brightness(0) invert(1)`) because they sit on the blue part of the gradient. Add or remove customers there only.

### 2026-12-04 - Product families section (Halyard integrations style)
- `.fam` (navy) follows `.ship`; it replaced the old "Products / Three families on one backbone" section. Files: `fam.css`, `fam.js`. Product lists live in `.fam-grid` panels; keep the tab counts in sync when products change. Translated home pages still use the old section. See `DOCS/ADR/0004-product-families-section.md`.

### 2026-12-04 - Added "Ship more. Page less." panel
- `.ship` section (white, headline "Cross-border traffic stays on our network" on two lines with "our network" in a blue gradient highlight, instead of Halyard's "Ship more. Page less."; the KPI band below repeats the same h2, review that) sits right after the hero, before the console section. Files: `ship.css`, `ship.js`. Its incident content is illustrative and labelled so; keep it labelled and never add invented customer figures. See `DOCS/ADR/0003-ship-more-page-less-panel.md`.

### 2026-12-04 - Home header restyled (Halyard-style, replaces the Parity-style header)
- On `index.html` only, `hero.css` makes the site header Halyard-style: transparent over the hero (hero extends under it via a -68px margin), `.solid` midnight from the first 40px of scroll (toggled in `globe.js`; it must not wait for the hero to leave, because the hero's bottom is white and the white header text would vanish on it), links centred only from 1500px, glass ghost-pill CTA, glass menus in both themes. Other pages keep the white header; port the block at the end of `hero.css` to `style.css` when the whole site should match.

### 2026-12-04 - Hero switched to Halyard style
- Hero is `.hly` (gradient + dot globe in `globe.js`). The blues are Halyard's exact stops (#030826, #0b26c9, #1f6bff, #a9cdff, white), not EdgeUno teal, by user request. The hero must always end in pure white (gradient stops plus a `.hly::after` fade) so it blends into the white `.ship` section below. The globe is sized from the viewport height, not the hero height, so making the hero taller does not enlarge it. Headline font stays Outfit 300; accent is amber. Do not add Newsreader or lime.
- The Parity console (`.pty`) is now a standalone section after the hero; uses the same blues (navy to #0b26c9) and starts with a hard seam after the hero's white bottom.
- See `DOCS/ADR/0002-halyard-hero-and-console-section.md`.

### 2026-12-04 - Home hero restyled (Parity-style)
- `index.html` now uses `.pty` (pinned hero) and `.kpis` (KPI band). Styles/behaviour are in `hero.css` and `hero.js`; do not move them into `style.css`/`app.js`.
- The cross-border console lives in the hero. Its extra scroll lines use only real stats (peers, sites, IXs); never add invented measurements.
- Hero background is a Plume-style dot grid (base dots, sweeping band, pointer spotlight) on a sea-dark to midnight gradient. No flower or glow blobs; keep it that way.
- Not yet ported: `es/index.html`, `pt-br/index.html`, `zh/index.html` still use the old hero. Port them to match. See `DOCS/ADR/0001-home-hero-scroll-zoom.md`.
