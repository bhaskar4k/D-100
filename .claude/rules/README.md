# .claude/rules/

Cross-project rules followed by every project in this repo (`app/`, `api/`, `data-polish-py/`). Each file states one rule and the reason it exists — Claude needs the *why* so judgment calls go the right way.

The project CLAUDE.md files import these at the top via `@../.claude/rules/<file>.md`. To add a rule, drop a new file here and add the import line to each project's CLAUDE.md.

## Index

- [enum-contracts.md](enum-contracts.md) — numeric and string enum values are cross-process contracts
- [response-shape.md](response-shape.md) — SuccessDto / ErrorDto shape, HTTP 200 for business errors
- [no-emojis.md](no-emojis.md) — no emojis in code
- [naming.md](naming.md) — PascalCase for public API surface
- [password-handling.md](password-handling.md) — passwords stored plain-text, do not one-side hash
- [atomic-file-writes.md](atomic-file-writes.md) — `.tmp` + `os.replace`, `.bak` rollback contract
- [commit-style.md](commit-style.md) — commit messages are short imperative lines with no attribution
