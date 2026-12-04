# Changelog

## [Unreleased]
### Added
- `.gitignore` for OS and editor files, secrets (`.env*`), dependencies, logs and local Claude settings.
- Home hero with a scroll-zoom console and a KPI band, in new `hero.css` and `hero.js` (see ADR 0001).
- `tests/hero.cjs` smoke test for the hero console, zoom and KPI values.
- white control panel (headline: "Cross-border traffic stays on our network", after Halyard's "Ship more. Page less.") section after the hero (`ship.css`, `ship.js`, ADR 0003).
- Product families section (`fam.css`, `fam.js`, ADR 0004): family tabs with animated product tiles.
- `AGENTS.md`, `CLAUDE.md`, `awareness.md` and `DOCS/ADR/` to guide agents and record decisions.

### Changed
- Home header stays visible while scrolling: it turns solid midnight after the first 40px instead of waiting for the hero to leave.
- Console dots are hidden at rest and fade in only as the console grows, so the section gradient reads cleanly.
- Families, console and KPI sections share one continuous gradient (white, darker, darkest, lighter, white) via `.gflow`; the white panel headline is "Ship more. Page less." again.
- KPI band ("AS7195 in numbers") now mirrors the families section (navy to blue with dots) and fades into the next section's colour in both themes.
- Console section now blends into the families section and carries the cross-border headline, text and buttons; KPI band retitled "AS7195 in numbers".
- Footer reorganised after Prism footer on every page: brand and social buttons left, four link columns right, hairline, single bottom row (`footer.css`, `app.js`, ADR 0005).
- Customer logos moved from the Customers section into a Parity-style row at the bottom of the home hero.
- `index.html`: the Products section moved up and became the Halyard-style `.fam` section.
- `index.html`: the cross-border console moved into the hero, and the stats row became KPI cards.

### Changed (header)
- Home page header restyled like Halyard: midnight that blends into the hero, centred links on wide screens, glass ghost-pill CTA and glass dropdowns (`hero.css`, home only).

### Changed (hero style)
- Hero now follows Halyard: drifting gradient, dot globe (`globe.js`), light centred headline; the Parity console moved to its own section below (ADR 0002).

### Changed (hero background)
- Hero background is now a dotted grid on a lighter EdgeUno gradient (Plume-style), replacing the glow.

### Removed
- Network map from the home hero (other pages keep their maps).
