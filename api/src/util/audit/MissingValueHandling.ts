import { TrueFalse } from "../../enum/CommonEnum";
import { MissingValueHandlingExtraData } from "../../entity/audit/MissingValueHandlingEntity";
import { ColumnStateEntity } from "../../entity/audit/Common";


/* Builds a column-state snapshot from a T_COLUMN row. */
export function BuildColumnStateFromRow(row: {
    type: number;
    nullable: number;
    unique_count: number | bigint;
    null_value_count: number | bigint;
}): ColumnStateEntity {
    return {
        datatype: Number(row.type),
        nullable: Number(row.nullable) === TrueFalse.True,
        unique_count: Number(row.unique_count),
        null_value_count: Number(row.null_value_count),
    };
}


/* Builds a column-state snapshot from the metadata Python returns. */
export function BuildColumnStateFromMetadata(
    datatype: number,
    nullable: boolean,
    uniqueCount: number,
    nullValueCount: number
): ColumnStateEntity {
    return {
        datatype,
        nullable,
        unique_count: uniqueCount,
        null_value_count: nullValueCount,
    };
}


/* Builds the extra_data saved with a missing-value handling history row. */
export function BuildMissingValueHandlingExtraData(
    replacementStrategy: string,
    constantValue: string | null
): MissingValueHandlingExtraData {
    return {
        replacement_strategy: replacementStrategy,
        constant_value: constantValue,
    };
}


/* Returns replacement_strategy from parsed extra_data, or null if it's missing or invalid. */
export function ExtractReplacementStrategyEnumFromExtraData(extraData: unknown): string | null {
    if (!extraData || typeof extraData !== "object" || Array.isArray(extraData)) {
        return null;
    }
    const value = (extraData as { replacement_strategy?: unknown }).replacement_strategy;
    return typeof value === "string" && value.length > 0 ? value : null;
}


/* Returns a copy of extra_data without replacement_strategy,
   since the response already has it as replacement_strategy_name. */
export function StripReplacementStrategyFromExtraData(extraData: unknown): unknown {
    if (!extraData || typeof extraData !== "object" || Array.isArray(extraData)) {
        return extraData;
    }
    const { replacement_strategy, ...rest } = extraData as { replacement_strategy?: unknown } & Record<string, unknown>;
    void replacement_strategy; // Marks the removed field as used
    return rest;
}
