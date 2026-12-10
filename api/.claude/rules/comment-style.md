# Comment style (api project)

Follow these rules for every comment written or changed in this project.

## Above every function

Every function and method (business, controller, util, middleware, config, worker job, seeder, runner) gets a `/* */` comment directly above it, saying what it does.

- One line when that is enough; two or three lines at most.
- Later lines start in the **same column as `/*`**, with no extra indent.
- Mention what it returns when that matters, e.g. "Returns an error message, or null on success."

```ts
/* Processes one dataset: reads its metadata, converts it to parquet and saves the results.
On any error the dataset is marked FAILED. */
async function ProcessDataset(DatasetId: number): Promise<void> {
```

Inside a class, the later lines line up with the indented `/*`:

```ts
export class ProcessingBusiness {
    /* Fetches queue status from the job server over HTTP.
    Returns an empty list if the job server can't be reached. */
    static async GetQueueStatus(): Promise<QueueStatus[]> {
```

## Inside a function

Above a block of code, use a single `//` line that says what the block does:

```ts
// Pulls out user data
const [rows] = await pool.query<UserProfileRow[]>(...);
```

- One line only; never stack several `//` lines.
- Start with a verb: "Reads…", "Checks…", "Marks the dataset IN_QUEUE…", "Sends the job to RabbitMQ".
- Only above meaningful steps (a query, a validation, a Python call, a transaction). Don't comment every line or obvious code.

## Interfaces, enums, constants and classes

Use a single `//` line above them when a note is useful, e.g. `// Stored as numbers: never renumber, only add`.

## Wording

- Straightforward and to the point; no long explanations or history.
- Simple words a new developer understands quickly.
- Describe what the code does now. Keep comments up to date when the code changes.
- Leave commented-out code (e.g. `// console.log(...)`) as it is.
