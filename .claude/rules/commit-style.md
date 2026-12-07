# Commit style

Commit messages in this repo are single short imperative sentences in plain English, no prefix, no body, no attribution footer. Examples from `git log`:

```
Change password done
My Profile page fix
User profile page done
Filesize update while file column rename at t_user_storage table
Storage control page's size precision changed from 2 to 6
Moved the dataset filesize and user's usage update into a common util and used it
```

**Rule:** match this style. Do not use Conventional Commits (`feat:`, `fix:`, `chore:`), do not add a body unless the user asks, and do not append an attribution or `Co-Authored-By` footer — the user's own commits have none.

**Why:** the history is already uniform in this style, and the user has not asked for machine-readable prefixes or attribution lines.

**How to apply:** keep the subject under ~72 chars, start with a capital, present tense (`Update`, `Fix`, `Add`), name the thing that changed. If a change really warrants a body, ask first.
