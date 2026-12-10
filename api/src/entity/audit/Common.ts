// Column snapshot saved as JSON in column history (datatype is the DataType id). Add fields, never remove
export interface ColumnStateEntity {
    datatype: number;
    nullable: boolean;
    unique_count: number;
    null_value_count: number;
}


// Column snapshot sent to the client, with datatype as its name (e.g. "Integer")
export interface NormalizedColumnStateEntity {
    datatype: string | null;
    nullable: boolean;
    unique_count: number;
    null_value_count: number;
}
