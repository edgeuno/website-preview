# 0003 - "Ship more. Page less." control panel section

**Status:** accepted
**Date:** 2026-12-04
**Spec:** User request in session (Halyard section 2, white control panel after the hero)
**Deciders:** José Martínez

## Context

After the Halyard-style hero the user wants Halyard's second section: a white app panel that builds itself.

## Decision

- Headline is "Cross-border traffic stays on our network" (user request) instead of Halyard's "Ship more. Page less.".
- New `.ship` section right after the hero, in `ship.css` and `ship.js`, loaded only by `index.html`.
- Panel content is adapted to EdgeUno networking (packet loss on gru1 to eze1, a second-path fix) and labelled "Illustrative example". Only the 28 ms baseline comes from real site data.
- Colours are fixed (white ground, Halyard ink and blues) and do not follow the dark theme. The primary action uses EdgeUno amber and the logo tile uses EdgeUno sea.
- Skipped from Halyard: scroll-linked layer offsets (`--d`) for this section.

## Consequences

- The panel is illustrative; do not present its numbers as customer data.
- Two more files for the home page (`ship.css`, `ship.js`).

## Links

- Related: ADR 0002, `ship.css`, `ship.js`, `tests/hero.cjs`
