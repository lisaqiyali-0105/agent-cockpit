mod session;
mod pty;
mod watcher;
mod logger;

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
fn set_badge(count: u32) {
    #[cfg(target_os = "macos")]
    unsafe {
        use objc::runtime::Object;
        use objc::{msg_send, sel, sel_impl, class};
        let label = if count > 0 { count.to_string() } else { String::new() };
        let app: *mut Object = msg_send![class!(NSApplication), sharedApplication];
        let dock_tile: *mut Object = msg_send![app, dockTile];
        if label.is_empty() {
            let _: () = msg_send![dock_tile, setBadgeLabel: std::ptr::null::<Object>()];
        } else {
            let ns_label = std::ffi::CString::new(label).unwrap();
            let ns_string: *mut Object = msg_send![class!(NSString), stringWithUTF8String: ns_label.as_ptr()];
            let _: () = msg_send![dock_tile, setBadgeLabel: ns_string];
        }
        let _: () = msg_send![dock_tile, display];
    }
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
        .invoke_handler(tauri::generate_handler![greet, create_task, send_input, set_badge])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
