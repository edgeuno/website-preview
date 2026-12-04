# AGENTS.md

Instructions for AI agents working in this repository (`website-preview`, EdgeUno static site).

## Project

- Static HTML/CSS/JS site. Pages live in the root; translations in `es/`, `pt-br/`, `zh/`.
- Tests in `tests/`. Integrations in `integrations/`.

## Language

- The user may give instructions in English, Spanish, or Portuguese.
- Always write all documentation, code, comments, identifiers, commit messages, and changelog entries in English, regardless of the language of the instruction.
- Exception: user-facing site content in translated pages (`es/`, `pt-br/`, `zh/`) stays in its target language.

## Rules

- Keep changes minimal; do not add dependencies or abstractions unless requested.
- When changing a page, check whether translated versions exist (`es/`, `pt-br/`, `zh/`) and keep them consistent.
- Never put secrets in code or tracked files.
- Update `CHANGELOG.md` in every commit that changes behavior, config, or docs.

## Documentation

- Record every change and architectural decision as an ADR in `DOCS/ADR/`, using `DOCS/ADR/0000-template.md`.
- Name files `NNNN-short-title.md` with sequential numbers (`0001`, `0002`, ...).
- Whenever you detect a change that must stay coherent with the rest of the repo (shared patterns, naming, structure, translations, conventions), record it in `awareness.md` (repo root) right away: what changed, where, and why it matters for future work.
