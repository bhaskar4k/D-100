import { TrueFalse } from "../../enum/CommonEnum";
import { DataType } from "../../enum/DataType";
import {
    MissingValueHandlingExtraData,
    MissingValueHandlingStateEntity
} from "../../entity/audit/MissingValueHandlingEntity";


export function BuildColumnStateFromRow(row: {
    type: number;
    nullable: number;
    unique_count: number | bigint;
    null_value_count: number | bigint;
}): MissingValueHandlingStateEntity {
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
): MissingValueHandlingStateEntity {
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


// Returns a shallow copy of the column state with `datatype` resolved from its numeric
// DataType id to its enum name (e.g. 1 -> "Integer"). The on-disk row keeps the id — we only
// shape the outgoing payload here. State snapshots no longer carry `replacement_strategy`
// (that moved to `extra_data`), so nothing to strip there anymore.
export function NormalizeColumnStateForClient(state: unknown): unknown {
    if (!state || typeof state !== "object" || Array.isArray(state)) {
        return state;
    }
    const { datatype, ...rest } = state as MissingValueHandlingStateEntity & Record<string, unknown>;

    const datatypeName = typeof datatype === "number"
        ? (DataType[datatype] ?? "Unknown")
        : null;

    return { ...rest, datatype: datatypeName };
}
