import { ConnectionPool } from "../../data-access-layer/database";
import { StorageMaster, STORAGE_MASTER_BYTES } from "../../enum/StorageMasterEnum";


// storage is a number of bytes, or a string for the UNLIMITED plan (too large for a JS number)
interface StorageMasterSeed {
    name: string;
    enum: StorageMaster;
    storage: number | string;
    is_active: number;
}


// Storage plans; sizes come from STORAGE_MASTER_BYTES
const plans: StorageMasterSeed[] = [
    { name: "Bronze Plan", enum: StorageMaster.BRONZE, storage: STORAGE_MASTER_BYTES[StorageMaster.BRONZE], is_active: 1 },
    { name: "Silver Plan", enum: StorageMaster.SILVER, storage: STORAGE_MASTER_BYTES[StorageMaster.SILVER], is_active: 1 },
    { name: "Iron Plan", enum: StorageMaster.IRON, storage: STORAGE_MASTER_BYTES[StorageMaster.IRON], is_active: 1 },
    { name: "Gold Plan", enum: StorageMaster.GOLD, storage: STORAGE_MASTER_BYTES[StorageMaster.GOLD], is_active: 1 },
    { name: "Diamond Plan", enum: StorageMaster.DIAMOND, storage: STORAGE_MASTER_BYTES[StorageMaster.DIAMOND], is_active: 1 },
    { name: "Unlimited Plan", enum: StorageMaster.UNLIMITED, storage: STORAGE_MASTER_BYTES[StorageMaster.UNLIMITED], is_active: 1 },
];


/* Inserts each storage plan, or updates it if it already exists. */
export async function SeedTStorageMaster(): Promise<void> {
    const pool = await ConnectionPool;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        for (const item of plans) {
            // Finds the plan (`enum` is a reserved word, so it needs backticks)
            const [existing] = await connection.execute<any[]>(
                `SELECT ID
                 FROM T_STORAGE_MASTER
                 WHERE \`enum\` = ?
                 LIMIT 1`,
                [item.enum]
            );

            if (existing.length > 0) {
                await connection.execute(
                    `UPDATE T_STORAGE_MASTER
                     SET NAME = ?,
                         STORAGE = ?,
                         IS_ACTIVE = ?
                     WHERE ID = ?`,
                    [item.name, item.storage, item.is_active, existing[0].ID]
                );
            } else {
                await connection.execute(
                    `INSERT INTO T_STORAGE_MASTER
                        (NAME, \`enum\`, STORAGE, IS_ACTIVE)
                     VALUES (?, ?, ?, ?)`,
                    [item.name, item.enum, item.storage, item.is_active]
                );
            }
        }

        await connection.commit();

        console.log("✅ T_STORAGE_MASTER Seeded Successfully.");
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}
