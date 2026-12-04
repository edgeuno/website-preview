# 0004 - Product families as a Halyard-style tile section

**Status:** accepted
**Date:** 2026-12-04
**Spec:** User request in session (Halyard section 3 hosting "Three families on one backbone")
**Deciders:** José Martínez

## Context

Halyard's third section is a navy grid of dot-glyph tiles. The user wants it to host EdgeUno's "Three families on one backbone", with the main categories first and their subcategories inside.

## Decision

- New `.fam` section after the white `.ship` panel, in `fam.css` and `fam.js`. It replaces the old "Products" section lower on the page (same text, same links).
- Three family tiles (Connectivity, Edge, Security) act as tabs; the selected family shows its products as tiles that arrive in a diagonal wave. Product counts come from the old section (4, 7, 2).
- Every tile gets a 5x5 dot-matrix glyph hashed from its name (Halyard's method), generated statically into the HTML so no script is needed for it.
- Kept EdgeUno's headline and lead instead of Halyard's "It reads the stack you already run.".
- Tabs support arrow keys; without JS or with reduced motion every tile is simply visible.

## Consequences

- Adding a product means adding an `<li>` to the right `.fam-grid` and bumping the count in its tab.
- `es/`, `pt-br/` and `zh/` home pages still use the old Products section.

## Links

- Related: ADR 0002, ADR 0003, `fam.css`, `fam.js`, `tests/hero.cjs`
