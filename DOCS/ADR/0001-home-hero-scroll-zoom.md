# 0001 - Home hero with scroll-zoom console and KPI band

**Status:** accepted
**Date:** 2026-12-04
**Spec:** User request in session (Parity-style hero, EdgeUno colours)
**Deciders:** José Martínez

## Context

The home hero was a two-column layout with a network map, followed by a plain stats row, and the "Cross-border traffic stays on our network" console sat far down the page. The goal was a Parity-style first screen (centred copy, glowing console, scroll zoom) that keeps EdgeUno colours and copy.

## Decision

- Replace the hero, the stats row and the cross-border section in `index.html` with two sections: `.pty` (pinned hero) and `.kpis` (KPI band).
- The existing cross-border console moves into the hero. It grows and rises as the page scrolls, and extra lines (peers, sites, internet exchanges) appear with the scroll.
- The four stats become the KPI cards. The cross-border heading, text and links move to the KPI band header.
- Styles and behaviour live in new `hero.css` and `hero.js`, loaded only by `index.html`. `style.css` and the other pages are untouched.
- Vanilla CSS/JS: the site is static, so the React component was ported, not embedded.

## Consequences

- The network map no longer appears in the home hero (the map markup was removed from `index.html`; `style.css` map rules remain for other pages).
- `es/`, `pt-br/` and `zh/` home pages still use the old hero until they are ported.
- Scroll progress is written to a `--q` CSS variable, so the zoom is plain CSS driven by one scroll listener.

## Alternatives Considered

| Option | Pros | Cons | Why Not |
|--------|------|------|---------|
| Embed the React component | Exact port | Adds a build step and React to a static site | Site has no build tooling |
| Edit `style.css` and `app.js` | One file each | Both are over the file-size limit already | Isolated files are safer |

## Links

- Supersedes: N/A
- Related: `awareness.md`, `hero.css`, `hero.js`, `tests/hero.cjs`
