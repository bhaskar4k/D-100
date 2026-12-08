// Snapshot of a T_COLUMN row written into T_DATASET_COLUMN_HISTORY.previous_state /
// current_state as JSON. `datatype` is the numeric DataType id. The shape is the contract
// with any consumer that reads history rows; add fields with care, never remove.
export interface ColumnStateEntity {
    datatype: number;
    nullable: boolean;
    unique_count: number;
    null_value_count: number;
}


// Column-state snapshot as sent to the client: same fields as the stored snapshot, but
// `datatype` is resolved from its numeric DataType id to its enum name (e.g. "Integer").
// Null when the stored id is missing or not a number.
export interface NormalizedColumnStateEntity {
    datatype: string | null;
    nullable: boolean;
    unique_count: number;
    null_value_count: number;
}
