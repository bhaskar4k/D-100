import fs from "fs/promises";
import { Logger } from "../log/Logger";


/* Returns a file's size in bytes, or null (and logs) if it can't be read.
   Use fs.stat directly when a missing file must fail the operation. */
export async function SafeGetFileSize(FilePath: string, Context: string = ""): Promise<number | null> {
    try {
        const stat = await fs.stat(FilePath);
        return stat.size;
    } catch (error) {
        const prefix = Context ? `${Context}: ` : "";
        await Logger.Error(`${prefix}could not stat file at ${FilePath}.`, error);
        return null;
    }
}
