# ADR-005: Workspace Spec-Gate Enforcement (`AGENTS.md`)

- **Status:** Active (2026-12-10)
- **Context:** Ad-hoc prompt-by-prompt changes previously risked shifting features without updating specs.
- **Decision:** Enforce documentation-first verification via root `AGENTS.md`: undocumented functionality must pause and request explicit confirmation, then update `Project-Documentation/` before implementation.
