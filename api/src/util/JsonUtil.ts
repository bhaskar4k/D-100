import { Logger } from "../log/Logger";

/* Parses JSON; returns null (and logs) if the text is invalid. */
export function SafeJsonParse<T = unknown>(value: string): T | null {
    try {
        return JSON.parse(value) as T;
    } catch (error) {
        void Logger.Error(`Failed to parse JSON: '${value}'`, error);
        return null;
    }
}