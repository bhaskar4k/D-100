import { TrueFalse } from "../../enum/CommonEnum";
import { MissingValueHandlingExtraData } from "../../entity/audit/MissingValueHandlingEntity";
import { ColumnStateEntity } from "../../entity/audit/Common";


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


export function BuildMissingValueHandlingExtraData(
    replacementStrategy: string,
    constantValue: string | null
): MissingValueHandlingExtraData {
    return {
        replacement_strategy: replacementStrategy,
        constant_value: constantValue,
    };
}


// Pulls `replacement_strategy` off a parsed `extra_data` object. Returns null when it's
// missing, empty, or the object is malformed.
export function ExtractReplacementStrategyEnumFromExtraData(extraData: unknown): string | null {
    if (!extraData || typeof extraData !== "object" || Array.isArray(extraData)) {
        return null;
    }
    const value = (extraData as { replacement_strategy?: unknown }).replacement_strategy;
    return typeof value === "string" && value.length > 0 ? value : null;
}


// Returns a shallow copy of extra_data with `replacement_strategy` removed. The strategy is
// lifted to its own top-level `replacement_strategy_name` on the response, so keeping it on
// extra_data would duplicate the field in the client payload.
export function StripReplacementStrategyFromExtraData(extraData: unknown): unknown {
    if (!extraData || typeof extraData !== "object" || Array.isArray(extraData)) {
        return extraData;
    }
    const { replacement_strategy, ...rest } = extraData as { replacement_strategy?: unknown } & Record<string, unknown>;
    void replacement_strategy; // keeps TS from flagging the destructured var as unused
    return rest;
}
