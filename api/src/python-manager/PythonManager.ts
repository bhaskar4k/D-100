import { CallPython, ListPythonFunctions, PythonError, PythonResponse } from "./PythonBridge";
import { ErrorDto } from "../dto/ErrorDto";
import { HttpStatusCode } from "../enum/HttpStatusCode";
import { Logger } from "../log/Logger";

// Use these functions to call Python from anywhere in the api. They never throw

/* Runs a Python call; if Python can't run, logs it and returns an error response instead of throwing. */
async function Safe<T>(Description: string, Call: () => Promise<PythonResponse<T>>): Promise<PythonResponse<T>> {
    try {
        return await Call();
    } catch (error) {
        await Logger.Error(`Python Error: ${Description}`, error);

        const message = error instanceof PythonError ? error.message : "An unexpected error occurred while calling Python.";

        return new ErrorDto(null, message, HttpStatusCode.INTERNAL_SERVER_ERROR);
    }
}


/* Calls a Python function with keyword arguments. TimeoutMs overrides the default timeout. */
export function RunPython<T = unknown>(FunctionName: string, Kwargs: Record<string, unknown> = {}, TimeoutMs?: number): Promise<PythonResponse<T>> {
    return Safe(`call '${FunctionName}'`, () => CallPython<T>(FunctionName, Kwargs, TimeoutMs));
}


/* Returns the functions the Python package exposes. */
export function ListPython(): Promise<PythonResponse<string[]>> {
    return Safe("list functions", async () => ({
        success: true,
        message: "OK",
        data: await ListPythonFunctions(),
        statusCode: HttpStatusCode.OK
    }));
}
