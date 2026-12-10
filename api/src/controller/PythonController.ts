import path from "path";
import { Request, Response } from "express";
import { ListPython, RunPython } from "../python-manager/PythonManager";
import { ErrorDto } from "../dto/ErrorDto";
import { HttpStatusCode } from "../enum/HttpStatusCode";
import { Logger } from "../log/Logger";


// Test endpoints for the Python bridge
export class PythonController {
    /* Lists the Python functions that can be called. */
    static async Functions(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonFunctions -> Called", req.UserData?.id);

        const PythonOutput = await ListPython();

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }

    /* Checks that Python responds. */
    static async Ping(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonPing -> Called", req.UserData?.id);

        const PythonOutput = await RunPython("ping");
        console.log("PythonPing -> Output:", PythonOutput);

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }

    /* Sends text to Python and returns it back. */
    static async Echo(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonEcho -> Called", req.UserData?.id);
        
        const text = String(req.query["text"]) ?? "";
        
        const PythonOutput = await RunPython("echo", { text });
        console.log("PythonEcho -> Output:", PythonOutput);

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }

    /* Adds two numbers in Python. */
    static async Add(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonAdd -> Called", req.UserData?.id);

        const a = Number(String(req.query["a"]));
        const b = Number(String(req.query["b"]));

        const PythonOutput = await RunPython("add", { a, b });
        console.log("PythonAdd -> Output:", PythonOutput);

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }

    /* Divides two numbers in Python. */
    static async Divide(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonDivide -> Called", req.UserData?.id);

        const a = Number(String(req.query["a"]));
        const b = Number(String(req.query["b"]));

        const PythonOutput = await RunPython("divide", { a, b });
        console.log("PythonDivide -> Output:", PythonOutput);

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }

    /* Reads metadata of a fixed test file through Python. */
    static async GetFileMetadata(req: Request, res: Response): Promise<void> {
        await Logger.Info("PythonGetFileMetadata -> Called", req.UserData?.id);

        const FilePath = "D:\\Projects\\Data-Polish-Storage\\RAW\\01a16305-b905-7578-a8a5-f8e8f2c2b6de\\UploadedFile.csv"

        const PythonOutput = await RunPython("GetFileMetadata", { FilePath });
        console.log("PythonGetFileMetadata -> Output:", PythonOutput);

        res.status(HttpStatusCode.OK).json(PythonOutput);
    }
}
