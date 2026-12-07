# No emojis in code

**Rule:** do not add emojis to source files, UI strings, comments, or commit messages. The existing emojis in the API's startup `console.log` lines (✅ / ⌛ / ❌) are the one place they live — do not spread them.

**Why:** the user prefers plain text output across the UI and logs, and emojis in user-visible strings render inconsistently across fonts and languages.

**How to apply:** when writing a new log message, alert text, button label, or comment, use plain text. If asked to add emojis explicitly, ask which ones and where.
