import { Request, Response } from "express";
import { UploadBusiness } from "../business/UploadBusiness";
import { GetAllowedExtensions, IsSupportedFile } from "../util/DatasetUtil";
import { SuccessDto } from "../dto/SuccessDto";
import { ErrorDto } from "../dto/ErrorDto";
import { HttpStatusCode } from "../enum/HttpStatusCode";
import { Logger } from "../log/Logger";


export class UploadController {
    /* Starts a chunked upload after checking the file name, type and size. */
    static async Initiate(req: Request, res: Response): Promise<void> {
        try {
            await Logger.Info("UploadInitiate -> Called", req.UserData?.id);

            // Validates the file name, extension and size
            const { fileName, fileSize } = req.body ?? {};

            if (typeof fileName !== "string" || !fileName.trim()) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, "File name is required.", HttpStatusCode.BAD_REQUEST));
                return;
            }

            if (!IsSupportedFile(fileName)) {
                res.status(HttpStatusCode.OK).json(
                    new ErrorDto(false, `Unsupported file type. Allowed: ${GetAllowedExtensions().join(", ")}`, HttpStatusCode.BAD_REQUEST)
                );
                return;
            }

            if (!Number.isSafeInteger(fileSize) || fileSize <= 0) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, "A valid file size is required.", HttpStatusCode.BAD_REQUEST));
                return;
            }

            const result = await UploadBusiness.DoInitiate(String(req.UserData!.id), fileName, fileSize);

            if (result === null) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, "An unexpected error occurred while initiating upload.", HttpStatusCode.BAD_REQUEST));
                return;
            }

            res.status(HttpStatusCode.OK).json(new SuccessDto(result, "Upload initiated successfully.", HttpStatusCode.OK));
        } catch (error) {
            await Logger.Error("Upload Initiate Error", error, req.UserData?.id);

            res.status(HttpStatusCode.INTERNAL_SERVER_ERROR).json(
                new ErrorDto(false, "An unexpected error occurred while initiating upload.", HttpStatusCode.INTERNAL_SERVER_ERROR)
            );
        }
    }


    /* Receives one chunk of an upload as raw bytes. */
    static async Chunk(req: Request, res: Response): Promise<void> {
        try {
            await Logger.Info("UploadChunk -> Called", req.UserData?.id);

            const uploadId = String(req.params.uploadId);
            const index = Number(req.query.index);

            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, "Chunk data is required.", HttpStatusCode.BAD_REQUEST));
                return;
            }

            const error = await UploadBusiness.DoUploadChunk(String(req.UserData!.id), uploadId, index, req.body);

            if (error) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, error, HttpStatusCode.BAD_REQUEST));
                return;
            }

            res.status(HttpStatusCode.OK).json(new SuccessDto(true, "Chunk uploaded successfully.", HttpStatusCode.OK));
        } catch (error) {
            await Logger.Error("Upload Chunk Error", error, req.UserData?.id);

            res.status(HttpStatusCode.INTERNAL_SERVER_ERROR).json(
                new ErrorDto(false, "An unexpected error occurred while uploading chunk.", HttpStatusCode.INTERNAL_SERVER_ERROR)
            );
        }
    }


    /* Finishes an upload once all chunks have arrived. */
    static async Complete(req: Request, res: Response): Promise<void> {
        try {
            await Logger.Info("UploadComplete -> Called", req.UserData?.id);

            const uploadId = String(req.body?.uploadId ?? "");

            const error = await UploadBusiness.DoComplete(String(req.UserData!.id), uploadId);

            if (error) {
                res.status(HttpStatusCode.OK).json(new ErrorDto(false, error, HttpStatusCode.BAD_REQUEST));
                return;
            }

            res.status(HttpStatusCode.OK).json(new SuccessDto(true, "File uploaded successfully.", HttpStatusCode.OK));
        } catch (error) {
            await Logger.Error("Upload Complete Error", error, req.UserData?.id);

            res.status(HttpStatusCode.INTERNAL_SERVER_ERROR).json(
                new ErrorDto(false, "An unexpected error occurred while completing upload.", HttpStatusCode.INTERNAL_SERVER_ERROR)
            );
        }
    }
}
