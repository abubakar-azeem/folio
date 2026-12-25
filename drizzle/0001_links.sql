CREATE TABLE IF NOT EXISTS links (
  token TEXT PRIMARY KEY,
  workspace TEXT NOT NULL,
  document TEXT NOT NULL,
  permission TEXT NOT NULL CHECK(permission IN ('viewer','editor')),
  UNIQUE(workspace,document,permission),
  FOREIGN KEY(workspace,document) REFERENCES documents(workspace,id) ON DELETE CASCADE
);
