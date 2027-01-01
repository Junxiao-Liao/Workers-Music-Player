# Coding Rules

- Elegant FP style.
    - Type system, domained types.
    - HOFs.
    - Make modules self-contained and orthogonal. Split into small pieces with one responsibility.
- Verify behavior through complete end-to-end tests. End-to-end specs use `.e2e.ts`. Do not write unit tests; CI enforces their absence.
- Zero comments in code. Names, types, tests, and module boundaries carry the meaning.

# General

- Git: always commit with details, never with agent attributions.
- `docs/` holds short guides for people. Contracts, schema migrations, tests and code stay the reference for everything else.
