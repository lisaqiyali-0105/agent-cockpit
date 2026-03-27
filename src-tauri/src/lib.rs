mod session;
mod pty;
mod watcher;

use session::{SessionMap, new_session_map};
use std::io::Write;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn create_task(
    app: tauri::AppHandle,
    sessions: tauri::State<SessionMap>,
    id: String,
    name: String,
    folder: String,
) {
    pty::spawn_claude(app, sessions.inner().clone(), id, name, folder);
}

#[tauri::command]
fn send_input(
    sessions: tauri::State<SessionMap>,
    task_id: String,
    input: String,
) {
    let mut map = sessions.lock().unwrap();
    if let Some(session) = map.get_mut(&task_id) {
        if let Some(writer) = &mut session.writer {
            let _ = writer.write_all(input.as_bytes());
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(new_session_map())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![greet, create_task, send_input])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
