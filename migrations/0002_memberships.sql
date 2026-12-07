CREATE TABLE memberships (
  ensemble_id TEXT NOT NULL REFERENCES ensembles (id),
  account_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (ensemble_id, account_id),
  UNIQUE (ensemble_id, member_id)
);

CREATE INDEX memberships_by_account ON memberships (account_id);
