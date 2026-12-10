import { DataType } from "../../enum/DataType";
import { ColumnStateEntity, NormalizedColumnStateEntity } from "../../entity/audit/Common";


/* Returns a copy of the column state with the datatype id changed to its name (e.g. 1 -> "Integer").
   Returns null if the state is missing or not an object. */
export function NormalizeColumnState(
    state: ColumnStateEntity | null
): NormalizedColumnStateEntity | null {
    if (!state || typeof state !== "object" || Array.isArray(state)) {
        return null;
    }
    const { datatype, ...rest } = state;

    const datatypeName = typeof datatype === "number"
        ? (DataType[datatype] ?? "Unknown")
        : null;

    return { ...rest, datatype: datatypeName };
}
