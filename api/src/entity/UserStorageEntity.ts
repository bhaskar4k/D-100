import { RowDataPacket } from "mysql2";


// User storage row with its plan. Sizes are strings because BIGINT values can be too large for a JS number
export interface UserStorageRow extends RowDataPacket {
    allowed_storage: string;
    used_storage: string;
    plan_name: string | null;
    plan_enum: string | null;
}


// Storage details returned to the client; byte values are strings to keep full precision
export interface UserStorageDetailsResponse {
    allowedStorage: string;
    usedStorage: string;
    availableStorage: string;
    planName: string | null;
    planEnum: string | null;
}
