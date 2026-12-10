import { ResultSetHeader, RowDataPacket } from "mysql2";
import { ConnectionPool } from "../data-access-layer/database";
import { UserProfileRow, UserProfileDetailsResponse } from "../entity/UserProfileEntity";
import { Status, TrueFalse } from "../enum/CommonEnum";


interface PasswordRow extends RowDataPacket {
    password: string;
    active: number;
    deleted: number;
}


// Same minimum as the register form
const MinPasswordLength = 8;
const MaxPasswordLength = 255;


/* Converts a date value to an ISO string, or null if it's missing or invalid. */
function ToIsoString(value: string | Date | null): string | null {
    if (value === null || value === undefined) return null;
    const date = value instanceof Date ? value : new Date(value);
    return isNaN(date.getTime()) ? null : date.toISOString();
}


export class UserProfileBusiness {
    /* Returns the user's profile. The password is never read or returned. */
    static async DoGetUserProfile(UserId: number): Promise<UserProfileDetailsResponse | null> {
        const pool = await ConnectionPool;

        const [rows] = await pool.query<UserProfileRow[]>(
            `SELECT name,
                    email,
                    phone,
                    active,
                    deleted,
                    created_at,
                    modified_at
             FROM T_USER_MASTER
             WHERE id = ?
             LIMIT 1`,
            [UserId]
        );

        if (rows.length === 0) {
            return null;
        }

        const row = rows[0];

        return {
            name: row.name,
            email: row.email,
            phone: row.phone,
            isActive: row.active === Status.Active,
            isDeleted: row.deleted === TrueFalse.True,
            createdAt: ToIsoString(row.created_at) ?? "",
            modifiedAt: ToIsoString(row.modified_at),
        };
    }


    /* Changes the user's password after checking the current one.
       Returns an error message, or null on success. */
    static async DoChangePassword(
        UserId: number,
        CurrentPassword: string,
        NewPassword: string
    ): Promise<string | null> {
        // Validates the new password
        if (!CurrentPassword) {
            return "Current password is required.";
        }
        if (!NewPassword) {
            return "New password is required.";
        }
        if (NewPassword.length < MinPasswordLength) {
            return `New password must be at least ${MinPasswordLength} characters.`;
        }
        if (NewPassword.length > MaxPasswordLength) {
            return `New password must be ${MaxPasswordLength} characters or fewer.`;
        }
        if (NewPassword === CurrentPassword) {
            return "New password must be different from the current password.";
        }

        const pool = await ConnectionPool;

        const [rows] = await pool.query<PasswordRow[]>(
            `SELECT password, active, deleted
             FROM T_USER_MASTER
             WHERE id = ?
             LIMIT 1`,
            [UserId]
        );

        if (rows.length === 0) {
            return "User not found.";
        }

        const user = rows[0];

        // Rejects deleted or inactive accounts
        if (user.deleted === TrueFalse.True) {
            return "Account is deleted.";
        }
        if (user.active !== Status.Active) {
            return "Account is inactive.";
        }

        if (user.password !== CurrentPassword) {
            return "Current password is incorrect.";
        }

        const [result] = await pool.execute<ResultSetHeader>(
            `UPDATE T_USER_MASTER
             SET password = ?
             WHERE id = ?`,
            [NewPassword, UserId]
        );

        if (result.affectedRows !== 1) {
            return "Could not update the password. Please try again.";
        }

        return null;
    }
}
