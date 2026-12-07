# Enum values are cross-process contracts

The same enums are declared three times in this repo — once each in `app/src/app/enums/`, `api/src/enum/`, and `data-polish-py/src/data_polish/enums/` (plus a few string-constant blocks like `MissingValueReplacementStrategy` in `data-polish-py/.../processing/MissingValueHandler.py`). The numeric values and string names are the wire format between the browser, Node, Python, and the seeded database rows.

**Rule:** add new members to the end, never renumber existing ones, never rename a string enum value. If an enum must change, change all three copies in the same commit, update any seeded DB rows (`T_STORAGE_MASTER.enum`, `t_missing_value_replacement_strategy_master.replacment_strategy_enum`, menus), and add a migration if an existing value shifts.

**Why:** these values are stored in the DB and sent as integers/strings over HTTP and over the Node ↔ Python pipe. A one-sided rename or renumber silently mis-reads existing rows and past audit history, with no error at the boundary.

**How to apply:** before changing a file in `enums/`, grep for every mirror. The enums known to be mirrored are `DataType`, `HttpStatusCode`, `DownloadedFileType` (Excel=1/CSV=2/Parquet=3), `MissingValueReplacementStrategy`, `DatasetProcessingStatus`, `FileUploadStatus`, `StorageMaster`, `TrueFalse`, `DatasetHistoryActionType`, `MenuAccessType`, `UserStatus`.
