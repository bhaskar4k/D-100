# data-polish-py/ — Python helper package

## Shared rules

Follow the cross-project rules in [`.claude/rules/`](../.claude/rules/README.md) first. Each file states one rule and the reason it exists.

@../.claude/rules/enum-contracts.md
@../.claude/rules/response-shape.md
@../.claude/rules/no-emojis.md
@../.claude/rules/naming.md
@../.claude/rules/atomic-file-writes.md
@../.claude/rules/commit-style.md

---

Python package installed into `site-packages` and called by the Node API (`api/src/python-manager/`) as:

```
python -m data_polish list
python -m data_polish call <function_name>    # kwargs as JSON on stdin
```

Every invocation prints exactly one DTO-shaped JSON document to stdout and exits 0, so Node always has a response to parse.

## Build and install

From this folder:

```powershell
python -m pip install build
python -m build --wheel
python -m pip install --force-reinstall dist/data_polish-*.whl
```

**Rebuild and reinstall after every change.** The installed copy in `site-packages` is what Node runs, not the source folder. Verify with:

```powershell
python -m data_polish list
echo {} | python -m data_polish call ping
```

A `build.cmd` is provided as a one-shot.

## Layout

```
src/data_polish/
  __init__.py                package + version + imports that register @expose'd functions
  __main__.py                CLI entry used by Node (list / call)
  registry.py                @expose decorator + call() dispatcher
  functions.py               debug functions: ping, echo, add, divide
  dto/
    base_dto.py              frozen dataclass; to_dict() emits camelCase keys
    success_dto.py           success=True
    error_dto.py             success=False
  enums/
    data_type.py             DataType IntEnum + FromPolarsDtype mapper
    http_status_code.py      mirror of api/src/enum/HttpStatusCode.ts
  ingestion/
    DataReader.py            ReadFileAsPolarsLazyFrame, GetExtension, IsSupported
    FileReader.py            @expose GetFileMetadata, PreviewDataset; helper GetColumnMetadata
    FileWriter.py            @expose ConvertToParquet, DeleteColumnFromParquet, RenameColumnInParquet
    DownloadWriter.py        @expose GenerateDownloadableIngestedDatasetFile
  processing/
    MissingValueHandler.py   @expose HandleMissingValue
```

## Project-specific conventions

- **Only `@expose`'d functions are callable from Node.** Decorate a new function and it registers itself at import time. Arguments and return values cross the boundary as JSON.
- **Return `SuccessDto` or `ErrorDto`**, or any JSON-serialisable value (auto-wrapped in `SuccessDto`). Raising is fine too — the registry turns the exception into an `ErrorDto` with status 500 and a short traceback in `extraData`.
- **DTO constructor order**: `(data, message, status_code, extra_data=None)`. `to_dict()` emits `{success, message, data, statusCode, extraData?}`.
- **Use `HttpStatusCode` enum values**, never bare integers. `BAD_REQUEST` for validation, `NOT_FOUND` for missing files, `UNPROCESSABLE_ENTITY` for files that exist but cannot be read or transformed.

## Polars conventions

- Always build a `LazyFrame` with `ReadFileAsPolarsLazyFrame`. It sets `infer_schema_length=None` so column types come from the whole file, not a 100-row sample.
- For aggregates and metadata, keep everything inside the lazy plan (`select` + expressions + a single `collect`) so huge files stream.
- Write parquet with `SaveLazyFrameAsParquet` (uses `sink_parquet`) — never materialize the frame in memory for a write.

## Adding a function

```python
# src/data_polish/<module>.py
from ..dto import BaseDto, ErrorDto, SuccessDto
from ..enums import HttpStatusCode
from ..registry import expose

@expose
def MyFunction(FilePath: str, Limit: int = 10) -> BaseDto:
    if not os.path.isfile(FilePath):
        return ErrorDto(None, "File not found.", HttpStatusCode.NOT_FOUND)
    ...
    return SuccessDto({...}, "Done.", HttpStatusCode.OK)
```

Make sure the containing module is imported from `data_polish/__init__.py` (directly or through a subpackage's `__init__.py`), so the `@expose` side-effect runs at import time. Then rebuild and reinstall the wheel, and call from TypeScript via `RunPython<T>("MyFunction", { FilePath, Limit: 5 })`.

## Native compilation

The wheel is plain Python (byte-compiled `.pyc` files). Compiling to a native `.pyd` extension would need Cython and a C compiler (MSVC Build Tools on Windows), neither of which is set up yet.
