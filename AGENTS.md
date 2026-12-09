# Codex instructions

Keep work in this repository focused and economical. Use these instructions for Codex; do not load broad project history or unrelated files unless the task needs them.

## Project

- LinkedIn Aid is a browser extension built with WXT, Vue 3, TypeScript, and Vuetify.
- Source is under `src/`. Extension entrypoints are in `src/entrypoints/`; shared UI is in `src/components/`; data and API code is in `src/db/`, `src/graphql/`, `src/services/`, and `src/store/`.
- Package scripts are the source of truth for available commands. Common checks: `bun run compile`, `bun run build`; use Firefox variants only when the task concerns Firefox.

## UI and visual design

- Preserve the product's modern visual style and existing design language when changing UI; follow nearby components and established theme tokens rather than introducing an unrelated look.
- Follow Material Design best practices through Vuetify: use familiar component patterns, clear visual hierarchy, consistent spacing and typography, accessible contrast and interaction states, and responsive layouts.
- Prefer Vuetify components and theme variables over one-off custom controls or hard-coded visual values. Keep screens uncluttered and make primary actions easy to identify.
- In the Popup entrypoint (`src/entrypoints/popup/`), do not use Vuetify components or components that depend on Vuetify. Build popup UI with framework-independent components and styles.
- In Vue single-file components, leave a blank line between top-level `<script>`, `<template>`, and `<style>` blocks. Use blank lines in scripts and templates to separate logical groups; do not compress adjacent elements or attributes just to reduce line count. Favor readable indentation and whitespace over dense markup.

## Efficient workflow

- Start with `git status --short` and a narrow `rg` search for the relevant symbol or behavior. Read only the files that search identifies and their direct dependencies.
- For edits, inspect the target section and nearby conventions; avoid dumping whole directories, generated files, lockfiles, or `node_modules`.
- Make the smallest change that satisfies the request. Preserve unrelated user changes and inspect the final diff for scope.
- Preserve the surrounding code's line breaks and indentation. Keep files concise by avoiding unnecessary code, not by compressing readable code into one-liners.
- Format changed Vue and TypeScript files with `bun run format -- <file paths>`.
- Batch independent file reads or searches in one command. Prefer `rg`/`rg --files` over broad recursive dumps.
- Do not browse the web for repository questions. Browse only when the task needs current external facts or the user asks for research.
- Use a connected app/tool only when the task needs that app's data or action. For repository work, use the shell for search, edits, git status, and diffs; use the browser only for an actual UI check that cannot be answered from source.
- Avoid parallel agents for small tasks. Delegate only when the user requests it or independent research materially shortens substantial work.
- Do not run checks or tests unless the user asks for verification. If asked, choose the narrowest relevant package script and report its result.

## Commits

- Use Semantic Commit Messages in the Conventional Commits form: `<type>(<scope>): <imperative summary>`. Omit the scope when it adds no useful context.
- Choose a type that matches the change, commonly `feat`, `fix`, `refactor`, `docs`, `style`, `test`, `build`, or `chore`. Existing examples include `feat(crm): expand workspace routes` and `docs: add Codex repository instructions`.
- Keep the subject concise and specific. Use a body only when context, rationale, or migration details are not clear from the subject and diff.
- Mark incompatible changes with `!` after the type or scope and explain them with a `BREAKING CHANGE:` footer.
- Do not create a commit unless the user asks for one.

## Response style

- Keep updates and the final response concise. State changed files and verification only; include detail when it affects how the user should proceed.
- Ask only when a missing decision blocks progress. Otherwise make a reasonable assumption and continue.
