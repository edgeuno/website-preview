# 0005 - Footer structure after Prism footer

**Status:** accepted
**Date:** 2026-12-04
**Spec:** User request in session (structure and order of Prism footer, no Prism background)
**Deciders:** José Martínez

## Context

The footer was a five-column grid with a bottom row mixing legal links, account links, social links and the build stamp. The user wants Prism footer's organisation, keeping the site's own content and colours.

## Decision

- Layout: brand block top-left (logo, descriptor, address, square social buttons, language flags); the four link columns top-right; a hairline; one bottom row with copyright and legal links on the left and the account links and build stamp on the right.
- The Products column has 14 links, so on wide screens it is set in two sub-columns to balance the other three (Solutions, Network, Company), as Prism's columns are all short and even.
- Link hover uses Prism's underline that slides in from the left and out to the right; social buttons lift. Column headings are sentence case, medium weight.
- Styles live in `footer.css` (every selector starts with `.site-footer` because the file is imported before the rest of `style.css` and would otherwise lose the cascade), pulled in by an `@import` at the top of `style.css`, so all 252 pages get it without editing their markup.
- LinkedIn and X move from the bottom row into the social buttons with a small script at the end of `app.js`; the markup in the pages is unchanged. Only the two networks the site already links to are shown.
- Not taken from Prism: the WebGL hills background, the pixel grain, the walking demo underline, sound and the credit line.

## Consequences

- The footer markup stays generated per page; moving the socials happens at runtime.
- Adding a social network means adding its host and icon to the `ICON` map in `app.js` and a link in the bottom row.

## Links

- Related: `footer.css`, `app.js`, `tests/hero.cjs`
