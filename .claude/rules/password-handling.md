# Passwords are stored plain-text

**Rule:** passwords in `T_USER_MASTER.password` are stored as sent and compared with `===` (see `api/src/business/AuthenticationBusiness.ts` `DoLogin`, `api/src/business/UserProfileBusiness.ts` `DoChangePassword`). Do not introduce hashing on only one side.

**Why:** registration writes `password` straight to the column, login reads it back and compares with `===`, change-password reads/writes the same column. Hashing on just the write path (or just the read path) immediately locks every user out.

**How to apply:** if hashing is wanted, it is a project with its own migration — rehash existing rows, update every read site and every write site in the same change. Do not sprinkle `bcrypt.hash` into one controller as a cleanup. Flag it to the user before starting.
