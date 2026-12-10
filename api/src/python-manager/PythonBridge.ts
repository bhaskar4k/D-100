import { spawn } from "child_process";

// Runs `python -m data_polish call <function>`: arguments go in as JSON on stdin, the result comes back as JSON on stdout

const PythonExecutable = process.env.PYTHON_EXECUTABLE || "python";
const DefaultPythonTimeoutMs = Number(process.env.PYTHON_TIMEOUT_MS) || 60000;
const PythonPackage = "data_polish";


export class PythonError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "PythonError";
    }
}


/* Starts the Python package with the given arguments and input, and returns its stdout.
   Rejects if Python can't start, times out or prints nothing. */
function Run(Args: string[], Input: string, TimeoutMs: number = DefaultPythonTimeoutMs): Promise<string> {
    return new Promise((resolve, reject) => {
        const child = spawn(PythonExecutable, ["-m", PythonPackage, ...Args], {
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true
        });

        let stdout = "";
        let stderr = "";
        let timedOut = false;

        // Kills the process if it runs too long
        const timer = setTimeout(() => {
            timedOut = true;
            child.kill();
        }, TimeoutMs);

        child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
        child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));

        child.on("error", (error) => {
            clearTimeout(timer);
            reject(new PythonError(`Could not start '${PythonExecutable}': ${error.message}`));
        });

        child.on("close", (code) => {
            clearTimeout(timer);

            if (timedOut) {
                reject(new PythonError(`Python call timed out after ${TimeoutMs} ms.`));
            } else if (!stdout.trim()) {
                reject(new PythonError(`Python exited with code ${code} and no output. ${stderr.trim()}`.trim()));
            } else {
                resolve(stdout);
            }
        });

        // Sends the input; if the process already exited, 'close' reports it
        child.stdin.on("error", () => { /* process died early; 'close' reports it */ });
        child.stdin.end(Input);
    });
}


export interface PythonResponse<T = unknown> {
    success: boolean;
    message: string;
    data: T;
    statusCode: number;
    extraData?: any;
}


/* Parses Python's JSON output; throws PythonError if it isn't valid JSON. */
function Parse<T>(Output: string): PythonResponse<T> {
    try {
        return JSON.parse(Output) as PythonResponse<T>;
    } catch {
        throw new PythonError(`Python returned invalid JSON: ${Output.slice(0, 200)}`);
    }
}


/* Calls a Python function with keyword arguments and returns its response (check `success`).
   Throws PythonError only if Python can't run. TimeoutMs overrides the default timeout. */
export async function CallPython<T = unknown>(FunctionName: string, Kwargs: Record<string, unknown> = {}, TimeoutMs?: number): Promise<PythonResponse<T>> {
    return Parse<T>(await Run(["call", FunctionName], JSON.stringify(Kwargs), TimeoutMs));
}

/* Returns the names of the functions the Python package exposes. */
export async function ListPythonFunctions(): Promise<string[]> {
    return (await Parse<string[]>(await Run(["list"], ""))).data;
}
