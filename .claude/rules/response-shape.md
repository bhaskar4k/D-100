# Response shape: SuccessDto / ErrorDto, always HTTP 200 for business outcomes

Every API response — from Node to the browser, and from Python to Node — uses the same DTO shape:

```json
{"success": true|false, "message": "...", "data": ..., "statusCode": 200|400|..., "extraData": {...}}
```

The HTTP status code the server sends back is **200** for both the happy path and expected business failures. Reserve non-200 (`401` auth, `500` unexpected, `503` infra) for things the user cannot do anything about.

**Rule:** business methods either return their data or return a human-readable error string. The controller maps a string return to `ErrorDto` with `HttpStatusCode.BAD_REQUEST` and `res.status(200)`. Only the controller's outer `catch` returns 500. Never throw for validation.

**Why:** the Angular side (`JwtInterceptor` + every service subscription) checks `response.success` to decide what to show; pages assume a well-formed body is present on every reachable response. Returning HTTP 400 breaks that, and switching to thrown exceptions for validation would force every business method's caller to wrap it in try/catch.

**How to apply:** new endpoints match `AuthenticationController.Login` for the pattern — validate, call business, map `string` to `ErrorDto`, map value to `SuccessDto`, outer `try`/`catch` logs and returns 500. Python helpers mirror the same shape via `SuccessDto` / `ErrorDto` in `data-polish-py/src/data_polish/dto/`.
