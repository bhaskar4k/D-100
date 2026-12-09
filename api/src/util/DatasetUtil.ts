import path from "path";


export function GetAllowedExtensions(): string[] {
    return (process.env.UPLOAD_ALLOWED_EXTENSIONS || ".xlsx,.xls,.csv,.parquet")
        .split(",")
        .map((extension) => extension.trim().toLowerCase())
        .filter(Boolean)
        .map((extension) => (extension.startsWith(".") ? extension : `.${extension}`));
}


export function IsSupportedFile(FileName: string): boolean {
    return GetAllowedExtensions().includes(path.extname(FileName).toLowerCase());
}


export function BuildRawFilePath(DatasetUid: string, RAW_UPLOAD_PATH: string, UploadedFileName: string, Extension: string): string {
    return path.join(path.resolve(RAW_UPLOAD_PATH!), DatasetUid, `${UploadedFileName}${Extension}`);
}


export function BuildIngestFilePath(DatasetUid: string, INGEST_UPLOAD_PATH: string, UploadedFileName: string): string {
    return path.join(path.resolve(INGEST_UPLOAD_PATH!), DatasetUid, `${UploadedFileName}.parquet`);
}


export function BuildDatasetDownloadFolderPath(DOWNLOAD_TEMP_PATH: string, UserId: number, DatasetUid: string): string {
    return path.join(path.resolve(DOWNLOAD_TEMP_PATH!), String(UserId), String(DatasetUid), "IngestedDataset");
}


export function SanitizeDownloadBaseName(RawName: string): string {
    const Cleaned = (RawName ?? "").trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
    return Cleaned.length > 0 ? Cleaned : "dataset";
}