CREATE TABLE IF NOT EXISTS T_DATASET_HISTORY (
    id BIGINT NOT NULL AUTO_INCREMENT,
    dataset_id BIGINT NOT NULL,
    action_type VARCHAR(100) NOT NULL COMMENT 'DatasetActionType enum value (e.g. DATASET_RENAMING, DATASET_DOWNLOAD)',
    action_message TEXT NULL COMMENT 'action-specific message (e.g. "Removed 10 duplicate rows")',
    is_active INT NOT NULL DEFAULT 1,
    created_on DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_t_dataset_history_dataset_id (dataset_id),
    KEY idx_t_dataset_history_created_on (created_on)
);
