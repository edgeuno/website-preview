# 0002 - Halyard-style hero; Parity console becomes its own section

**Status:** accepted
**Date:** 2026-12-04
**Spec:** User request in session (hero after Halyard, Parity reused in another section)
**Deciders:** José Martínez

## Context

ADR 0001 put the Parity scroll-zoom console in the hero. The user preferred a Halyard-style first screen and wants Parity used in a different section.

## Decision

- New hero `.hly`: a drifting vertical gradient (midnight, navy, sea-dark, sea), a soft cyan glow, a canvas globe of white halftone dots (`globe.js`), a light centred headline, an amber pill CTA and a ghost pill. Layers lift at different rates as the hero scrolls away (`--d`).
- The `.pty` section stays right after the hero as a standalone console section headed "Measured, not promised." Its gradient starts at sea so it continues the hero.
- Headline type stays Outfit (brand font) at weight 300 instead of Halyard's Newsreader serif, to avoid a new font outside the brand guidelines.
- The accent is EdgeUno amber instead of Halyard's lime.

## Consequences

- `globe.js` is a third script loaded only by `index.html`.
- The `.pty` section position is provisional; moving it means moving one `<section>` block.
- Partially supersedes ADR 0001 (the console no longer lives in the hero).

## Alternatives Considered

| Option | Pros | Cons | Why Not |
|--------|------|------|---------|
| Load Newsreader | Closer to Halyard | Off-brand font, extra request | Brand guidelines use Outfit |
| Drop the Parity section | Shorter page | Loses work the user wants to reuse | User plans to use it elsewhere |

## Links

- Supersedes: 0001 (partially)
- Related: `hero.css`, `hero.js`, `globe.js`, `tests/hero.cjs`
