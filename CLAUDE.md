# Claude Code instructions

## Project

LinkedIn Aid is a browser extension built with WXT, Vue 3, TypeScript, and Vuetify. Entrypoints are in `src/entrypoints/`; shared UI is in `src/components/`; data and API code is in `src/db/`, `src/graphql/`, `src/services/`, and `src/store/`.

## UI and visual design

- Preserve the product's modern visual style and existing design language when changing UI; follow nearby components and established theme tokens rather than introducing an unrelated look.
- Follow Material Design best practices through Vuetify: use familiar component patterns, clear visual hierarchy, consistent spacing and typography, accessible contrast and interaction states, and responsive layouts.
- Prefer Vuetify components and theme variables over one-off custom controls or hard-coded visual values. Keep screens uncluttered and make primary actions easy to identify.
- In the Popup entrypoint (`src/entrypoints/popup/`), do not use Vuetify components or components that depend on Vuetify. Build popup UI with framework-independent components and styles.
- In Vue single-file components, leave a blank line between top-level `<script>`, `<template>`, and `<style>` blocks. Use blank lines in scripts and templates to separate logical groups; do not compress adjacent elements or attributes just to reduce line count. Favor readable indentation and whitespace over dense markup.

## Workflow

- Start with `git status --short` and a narrow `rg` search. Read only relevant files and direct dependencies.
- Keep changes focused, preserve unrelated user changes, and inspect the final diff.
- Use Bun and `bun.lock`; do not introduce another package manager or lockfile.
- Use `bun run compile` for type checking and `bun run build` for a Chrome build. Use Firefox variants only for Firefox-related work. Run checks only when requested.
- GraphQL operations are in `src/graphql/operations/`; `codegen.ts` and `bun run graphql:codegen` define generated GraphQL types. Avoid hand-editing generated output.
- Do not browse for repository questions. Use external research only when requested or needed for current external facts.
- Do not commit unless asked.

