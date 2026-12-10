import { RowDataPacket } from "mysql2";


// Profile row from T_USER_MASTER (no id or password)
export interface UserProfileRow extends RowDataPacket {
    name: string;
    email: string;
    phone: string;
    active: number;
    deleted: number;
    created_at: string | Date;
    modified_at: string | Date | null;
}


// Profile returned to the client; dates are ISO strings
export interface UserProfileDetailsResponse {
    name: string;
    email: string;
    phone: string;
    isActive: boolean;
    isDeleted: boolean;
    createdAt: string;
    modifiedAt: string | null;
}
