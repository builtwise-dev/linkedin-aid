# Claude Code instructions

## Project

LinkedIn Aid is a browser extension built with WXT, Vue 3, TypeScript, and Vuetify. Entrypoints are in `src/entrypoints/`; shared UI is in `src/components/`; data and API code is in `src/db/`, `src/graphql/`, `src/services/`, and `src/store/`.

## Workflow

- Start with `git status --short` and a narrow `rg` search. Read only relevant files and direct dependencies.
- Keep changes focused, preserve unrelated user changes, and inspect the final diff.
- Use Bun and `bun.lock`; do not introduce another package manager or lockfile.
- Use `bun run compile` for type checking and `bun run build` for a Chrome build. Use Firefox variants only for Firefox-related work. Run checks only when requested.
- GraphQL operations are in `src/graphql/operations/`; `codegen.ts` and `bun run graphql:codegen` define generated GraphQL types. Avoid hand-editing generated output.
- Do not browse for repository questions. Use external research only when requested or needed for current external facts.
- Do not commit unless asked.

