# app/ — Angular 19 frontend

## Shared rules

Follow the cross-project rules in [`.claude/rules/`](../.claude/rules/README.md) first. Each file states one rule and the reason it exists.

@../.claude/rules/enum-contracts.md
@../.claude/rules/response-shape.md
@../.claude/rules/no-emojis.md
@../.claude/rules/naming.md
@../.claude/rules/password-handling.md
@../.claude/rules/commit-style.md

---

Angular 19 standalone-component UI for Data Polish. Users upload CSV/Excel/Parquet, manage datasets, run data-cleaning jobs, and download results.

## Build and run

```powershell
npm start           # ng serve on http://localhost:4200
npm run build       # production build to dist/app/
npm run watch       # dev build with watch
```

A running `api/` server at the URL from `src/app/endpoints/endpoint.ts` is required for anything beyond the home page.

## Layout

```
src/app/
  app.component.*          root shell
  app.config.ts            providers: router + HttpClient with JwtInterceptor
  app.routes.ts            public routes + AuthGuard-protected children
  endpoints/endpoint.ts    base URL + every API route path
  middleware/
    AuthGuard.ts           localStorage token check
    JwtInterceptor.ts      attaches Bearer header, on 401 logs out
  services/                one @Injectable per API feature
  models/                  DTO shapes that mirror the api/ responses
  enums/                   enums that mirror api/src/enum/ (see enum-contracts rule)
  constants/commonConsts   ResponseTypeColor, JwtTokenKey ("DATA_POLISH_JWT"), DateFormat
  common/                  FileUtil, CommonUtil
  page-components/         route-level components (each in its own folder)
  page-components-shared/  reusable dialogs (CustomAlert, dataset-selection, preview-dataset, ...)
```

## Project-specific conventions

- **Standalone components only** — no NgModules. Pull dependencies into `imports: [...]`.
- **Alerts go through `CustomAlertComponent`** opened on `MatDialog`, with `data: { text, type: ResponseTypeColor.* }`. Do not use `alert()`, `window.confirm`, or plain toasts.
- **JWT token key** is the exported `JwtTokenKey` constant (`"DATA_POLISH_JWT"`). Never hardcode the string.
- **API calls** go through the matching service in `services/`, never direct `HttpClient` from a component. Routes come from `Endpoints.*` in `endpoints/endpoint.ts`, prefixed with `GetBaseURL()`.
- **Response handling**: every service returns `Observable<ApiResponseDto>`. Check `response.success` before using `response.data`; on `false`, show `response.message` through `CustomAlertComponent` with `ResponseTypeColor.ERROR`.
- **Models and enums mirror the API** 1:1 by field name and enum value.
- **Routes** live in `app.routes.ts`. New authenticated pages go under the `canActivate: [AuthGuard]` children block.

## Chunked upload

`services/upload.service.ts` drives the three-step upload (Initiate / Chunk / Complete) with per-chunk retry, a 5-second speed window, and a cancellable `Observable<UploadProgress>`. Components should subscribe to it; do not reimplement chunking inline.

## Testing the UI

The Angular dev server is just the frontend — it needs the backend running. See `api/CLAUDE.md` for how to start it. When testing a feature in a browser, confirm the golden path and at least one edge case before reporting it done.

## Build output

`dist/` and `node_modules/` are gitignored. The production build output under `dist/app/` is served by the API in some deployment layouts but is not committed.
