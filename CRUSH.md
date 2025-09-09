# CRUSH Configuration

## Build & Test
- `npm run build` – compile TypeScript.
- `npm run dev` – run in development mode with ts-node.
- `npm run start` – launch built server.
- `npm test` – runs lint, typecheck and any tests (none yet).
- To run a single test file: `npm test -- path/to/file.test.ts`.

## Lint & Formatting
- `npm run lint`: ESLint checks.
- `npm run lint:fix`: auto-fixes.
- `npm run format`: Prettier formats all `.ts`, `.js`, `.json`, `.md`.
- Run `npm run typecheck` to ensure TypeScript types are correct.

## Code Style Guidelines
- **Imports**: ES6 module syntax, sorted alphabetically. Use relative paths for local modules.
- **Formatting**: Prettier with default settings; no trailing commas in objects/arrays.
- **Naming**: PascalCase for classes/types, camelCase for variables/functions/constants. Prefix private fields with `_`.
- **Types**: Prefer `zod` schemas for runtime validation; use TypeScript types for compile‑time safety.
- **Error Handling**: Throw or return `Error` objects; never swallow errors. Use async/await and try/catch.
- **Logging**: Winston logger configured via environment variables.

## Miscellaneous
- No tests yet; add Jest or Vitest when needed.
- If you create a `.crush` directory, it will be ignored by Git.

---
This file is intended for agentic coding agents to understand build steps and style rules.