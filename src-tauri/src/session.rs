use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use portable_pty::SlavePty;

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub enum TaskStatus {
    Running,
    YourTurn,
    Complete,
}

pub struct Session {
    pub id: String,
    pub name: String,
    pub folder: String,
    pub status: TaskStatus,
    pub child: Option<Box<dyn portable_pty::Child + Send>>,
    pub writer: Option<Box<dyn std::io::Write + Send>>,
    pub slave: Option<Box<dyn SlavePty + Send>>,
}

pub type SessionMap = Arc<Mutex<HashMap<String, Session>>>;

pub fn new_session_map() -> SessionMap {
    Arc::new(Mutex::new(HashMap::new()))
}
