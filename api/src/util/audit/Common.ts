import { DataType } from "../../enum/DataType";
import { ColumnStateEntity, NormalizedColumnStateEntity } from "../../entity/audit/Common";


// Returns a copy of the column state with `datatype` resolved from its numeric DataType id
// to its enum name (e.g. 1 -> "Integer"). The on-disk row keeps the id — we only shape the
// outgoing payload here. Returns null when the stored snapshot is missing or not an object.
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
