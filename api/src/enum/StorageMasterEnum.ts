// Storage plan names stored in T_STORAGE_MASTER.enum: never rename, only add
export enum StorageMaster {
    BRONZE = "BRONZE",
    SILVER = "SILVER",
    IRON = "IRON",
    GOLD = "GOLD",
    DIAMOND = "DIAMOND",
    UNLIMITED = "UNLIMITED",
}

// 1 GiB in bytes (quotas are stored in bytes)
export const BYTES_PER_GIB = 1024 ** 3;
export const MAX_BIGINT_SIGNED = "9223372036854775807";

// Bytes allowed per plan. A new plan won't compile until its size is added here
export const STORAGE_MASTER_BYTES = {
    [StorageMaster.BRONZE]: 5 * BYTES_PER_GIB,
    [StorageMaster.SILVER]: 10 * BYTES_PER_GIB,
    [StorageMaster.IRON]: 20 * BYTES_PER_GIB,
    [StorageMaster.GOLD]: 50 * BYTES_PER_GIB,
    [StorageMaster.DIAMOND]: 100 * BYTES_PER_GIB,
    [StorageMaster.UNLIMITED]: MAX_BIGINT_SIGNED,
} satisfies Record<StorageMaster, number | string>;
