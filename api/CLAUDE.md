# api/ — Express 5 + TypeScript backend

## Shared rules

Follow the cross-project rules in [`.claude/rules/`](../.claude/rules/README.md) first. Each file states one rule and the reason it exists.

@../.claude/rules/enum-contracts.md
@../.claude/rules/response-shape.md
@../.claude/rules/no-emojis.md
@../.claude/rules/naming.md
@../.claude/rules/password-handling.md
@../.claude/rules/atomic-file-writes.md
@../.claude/rules/commit-style.md

---

REST API for D-100: auth, dataset lifecycle, uploads, data cleaning, download generation. MySQL + Redis + RabbitMQ + a Python helper package (`pyd-100`) called over stdin/stdout. Background workers run in a separate process (see `job.server.ts`).

## Build and run

Two independent processes — the HTTP API and the background-worker runner. Start them in separate terminals.

```powershell
npm run dev:api     # tsx watch src/api.server.ts   (HTTP server on PORT, default 3000)
npm run dev:job     # tsx watch src/job.server.ts   (background workers + queue consumers)
npm run build       # tsc to dist/ (both entry points compile together)
npm run start:api   # node dist/api.server.js
npm run start:job   # node dist/job.server.js
```

Either process can run on its own. The API publishes to RabbitMQ queues; the job process consumes them, so without `dev:job` running, `Dataset/Process` and `DataCleaning/HandleMissingValue` enqueue but nothing picks the messages up.

A `.env` file is required. Both processes throw at startup if any of these are missing: `RAW_UPLOAD_PATH`, `INGEST_UPLOAD_PATH`, `DOWNLOAD_TEMP_PATH`, `JWT_SECRET`, `ALLOW_ORIGIN`. DB/Redis/RabbitMQ have defaults.

Shared startup lives in [`src/Bootstrap.ts`](src/Bootstrap.ts): DB pool → Redis → RabbitMQ → storage folders → `CREATE TABLE IF NOT EXISTS` → idempotent seeds. Both servers call it; running it twice is safe because every DDL and every seeder is idempotent. Do not reorder these steps.

After infra init, `api.server.ts` calls `app.listen(PORT)`. `job.server.ts` calls `RegisterWorkerJobs()` then `WorkerJobManager.StartAll()`; its `setInterval` timers keep the event loop alive and SIGINT/SIGTERM is handled by the manager.

## Layout

```
src/
  Bootstrap.ts               shared infra init (DB, Redis, RabbitMQ, storage, tables, seeds)
  api.server.ts              HTTP entry — infra init + app.listen
  job.server.ts              worker entry — infra init + RegisterWorkerJobs + StartAll
  app.ts                     Express app + router mounts under /Api/*
  router/                    one file per feature; mounts JwtMiddleWare
  controller/                HTTP in/out, logging, status codes
  business/                  SQL + domain logic, one class per domain
  data-access-layer/
    database.ts              mysql2 pool (ConnectionPool promise)
    scripts/*.sql            DDL
    script-runner/           one runner per table, driven by CreateTables.ts
    data-seeder/             seeds menu, default user, storage plans, strategies
  config/                    Redis, RabbitMQ, JWT, CORS, storage folders
  middleware/JwtMiddleWare   full and Optional variants
  python-manager/            PythonBridge (spawn) + PythonManager (safe wrapper)
  worker-job/
    WorkerJob.ts             fixed-interval runner with overlap suppression
    WorkerJobManager.ts      lifecycle + SIGINT/SIGTERM
    WorkerJobRegistry.ts     where new jobs are registered
    QueueRegistry.ts         registered queues drive the Processing dashboard
    jobs/                    DatasetProcessingJob, MissingValueHandlingJob
  dto/                       SuccessDto, ErrorDto (shape shared across layers)
  entity/                    DB row and response types
  enum/                      see enum-contracts rule — do not renumber
  util/                      Auth, Cache keys, File, Json, Storage accounting, Upload
  log/Logger.ts              structured logging (also writes to T_LOG)
```

## Project-specific conventions

### Authentication

- Authorization header is `Bearer <uuidv7>`. The UUID keys a Redis entry whose value is the actual signed JWT. `JwtMiddleWare` verifies the JWT and sets `req.UserData = { auth: true, id }`.
- Use the default export `JwtMiddleWare` to require auth, and `OptionalJwtMiddleWare` only where guest and authed callers get different data (currently just `GetMenu`).
- `req.UserData!.id` is the user id downstream code expects. Always coerce with `Number(...)` before passing to business methods — the JWT payload id can come through as a string.

### SQL

- All queries go through `ConnectionPool` from `data-access-layer/database.ts`. Use `pool.execute` / `pool.query` with `?` placeholders; never interpolate values.
- Multi-step writes (user + storage quota, column rename + parquet rewrite, missing-value handling commit) run in a `connection.beginTransaction()` block with explicit `rollback` on the error path and `release()` in `finally`.
- `enum` is a MySQL reserved word — escape with backticks in `T_STORAGE_MASTER`.
- BIGINT columns that can exceed `Number.MAX_SAFE_INTEGER` (storage quotas) are `CAST(... AS CHAR)` in the SELECT and handled as `BigInt` in JS.

### Background jobs and queues

- Jobs are registered once in `WorkerJobRegistry.ts`. The manager starts them after bootstrap.
- Each job consumer wraps the work in a module-level `Semaphore` to cap parallelism. The outer `WorkerJob` also suppresses overlapping ticks.
- Each queue is registered in `QueueRegistry` so `/Api/Processing/GetQueueStatus` can report "N of M".
- On message failure, `nack(msg, false, false)` — don't requeue poisoned messages; the DB row is already flipped to `FAILED` inside the handler's own catch.

### Storage and quota

- Three disk roots: `RAW_UPLOAD_PATH` (as-uploaded), `INGEST_UPLOAD_PATH` (parquet mirror), `DOWNLOAD_TEMP_PATH` (scratch).
- `T_USER_STORAGE.used_storage` tracks both roots. It is bumped on upload-initiate (raw size) and after processing (parquet size), and adjusted via `util/StorageAccountingUtil.ApplyIngestedSizeChange` whenever the parquet is rewritten (column edit, missing-value handling). Any new parquet-mutating path must also call it.

### Calling Python

- All Python calls go through `python-manager/PythonManager.RunPython<T>(name, kwargs, timeoutMs?)`. It returns a `SuccessDto/ErrorDto`-shaped response and never throws for Python-side errors.
- `pyd_100` exposes a fixed set of `@expose`'d functions — see `pyd-100/CLAUDE.md`. Changing the Python API means rebuilding and reinstalling the wheel; the installed copy in `site-packages` is what runs, not the source folder.
- Node callers that wrap a file-mutating Python call in a DB transaction must honor the `.bak` rollback contract (see the atomic-file-writes shared rule).

## Adding a new feature

1. New enum/entity if needed, matching shapes across `app/`, `api/`, `pyd-100/`.
2. DAL script + runner if a new table.
3. Business method on an existing class, or a new class.
4. Controller that validates input, calls business, maps string-return to `ErrorDto`.
5. Router entry under the right JWT guard.
6. Add the endpoint path to `app/src/app/endpoints/endpoint.ts` and a method on the matching Angular service.
