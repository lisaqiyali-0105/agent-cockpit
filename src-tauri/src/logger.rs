use std::fs::{OpenOptions, create_dir_all};
use std::io::Write;
use std::path::PathBuf;
use chrono::Utc;

pub struct SessionLogger {
    path: PathBuf,
}

impl SessionLogger {
    pub fn new(task_id: &str) -> Self {
        let log_dir = dirs::home_dir()
            .unwrap_or_default()
            .join(".agent-cockpit")
            .join("logs");
        let _ = create_dir_all(&log_dir);
        Self { path: log_dir.join(format!("{}.jsonl", task_id)) }
    }

    pub fn write_chunk(&self, data: &str) {
        self.write_entry(serde_json::json!({
            "ts": Utc::now().to_rfc3339(),
            "type": "output",
            "data": data,
        }));
    }

    pub fn write_status(&self, status: &str) {
        self.write_entry(serde_json::json!({
            "ts": Utc::now().to_rfc3339(),
            "type": "status",
            "status": status,
        }));
    }

    fn write_entry(&self, entry: serde_json::Value) {
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&self.path) {
            let _ = writeln!(file, "{}", entry);
        }
    }
}
