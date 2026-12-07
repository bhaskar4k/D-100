# Naming: PascalCase for public API surface

Across all three projects the public surface of a class, service, or module uses **PascalCase** — including methods you'd normally expect in camelCase.

- API business + controller methods: `DoRegister`, `GetDetails`, `ChangePassword`.
- Angular component event handlers and service methods: `OnFileSelected`, `StartUpload`, `GetDetails`.
- Python functions exposed to Node: `GetFileMetadata`, `HandleMissingValue`. Their argument names are PascalCase too (`FilePath`, `ColumnName`) because Node passes them through verbatim as kwargs.
- Private fields, locals, and non-exposed helpers stay **camelCase** (`profileSubscription`, `uploadService`, `_apply_mean`).

**Rule:** match the surrounding style when adding a method. Do not rename existing methods to camelCase on the side; a drive-by rename breaks the HTTP + JSON-over-stdin contracts.

**Why:** the Node ↔ Python call is by name (`RunPython("HandleMissingValue", { FilePath, ColumnName })`), and Angular services line up with endpoint names (`Endpoints.UserProfile.ChangePassword`). The convention is intentional and already consistent — a mixed codebase is worse than the unusual convention.

**How to apply:** before renaming, grep for the method name across the repo. If it crosses the HTTP or Python boundary, change every caller in the same commit.
