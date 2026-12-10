import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { validate as IsValidUuid, version as UuidVersion } from "uuid";
import { RedisCaching } from "../caching/RedisCaching";
import { JwtSecret } from "../config/JwtConfig";
import { UserData } from "../entity/AuthenticationEntity";
import { HttpStatusCode } from "../enum/HttpStatusCode";
import { ErrorDto } from "../dto/ErrorDto";
import { GetSessionKey } from "../util/AuthUtil";
import { Logger } from "../log/Logger";

declare global {
    namespace Express {
        interface Request {
            UserData?: UserData;
        }
    }
}

/* Sends a 401 response with the given message. */
function Unauthorized(res: Response, message: string): void {
    res.status(HttpStatusCode.UNAUTHORIZED).json(new ErrorDto(false, message, HttpStatusCode.UNAUTHORIZED));
}

const GuestUser: UserData = { auth: false, id: 0 };

type ResolveResult = { user: UserData } | { error: string };

/* Reads the session id from the Bearer header, loads its JWT from Redis and verifies it.
   Returns the user, or an error message. */
async function ResolveUser(req: Request): Promise<ResolveResult> {
    // Reads the session id (a UUID v7) from the Authorization header
    const header = req.headers.authorization;
    const SessionUuid = header?.startsWith("Bearer ") ? header.slice(7).trim() : "";

    if (!SessionUuid || !IsValidUuid(SessionUuid) || UuidVersion(SessionUuid) !== 7) {
        return { error: "Invalid session." };
    }

    // Loads the session's JWT from Redis
    const JwtToken = await RedisCaching.Get(GetSessionKey(SessionUuid));

    if (!JwtToken) {
        return { error: "Session expired or not found." };
    }

    // Verifies the JWT and reads the user id from it
    let payload: jwt.JwtPayload;
    try {
        payload = jwt.verify(JwtToken, JwtSecret) as jwt.JwtPayload;
    } catch {
        return { error: "Invalid or expired token." };
    }

    return {
        user: {
            auth: true,
            id: payload.id
        }
    };
}

/* Logs the error and sends a 500 response. */
function ServerError(res: Response, error: unknown): void {
    void Logger.Error("JwtMiddleWare Error", error);

    res.status(HttpStatusCode.INTERNAL_SERVER_ERROR).json(
        new ErrorDto(false, "An unexpected error occurred while validating session.", HttpStatusCode.INTERNAL_SERVER_ERROR)
    );
}


/* Rejects the request with 401 unless it has a valid session. */
export async function JwtMiddleWare(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        const result = await ResolveUser(req);

        if ("error" in result) {
            Unauthorized(res, result.error);
            return;
        }

        req.UserData = result.user;
        next();
    } catch (error) {
        ServerError(res, error);
    }
}


/* Always lets the request through; req.UserData.auth says whether the session was valid. */
export async function OptionalJwtMiddleWare(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
        const result = await ResolveUser(req);

        req.UserData = "user" in result ? result.user : GuestUser;
        next();
    } catch (error) {
        ServerError(res, error);
    }
}

export default JwtMiddleWare;
