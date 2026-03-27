use portable_pty::{CommandBuilder, PtySize, native_pty_system};
use std::io::Read;
use tauri::{AppHandle, Emitter};
use crate::session::{Session, SessionMap, TaskStatus};
use crate::watcher::IdleWatcher;
use crate::logger::SessionLogger;

pub fn spawn_claude(
    app: AppHandle,
    sessions: SessionMap,
    id: String,
    name: String,
    folder: String,
) {
    std::thread::spawn(move || {
        let pty_system = native_pty_system();

        let pair = match pty_system.openpty(PtySize {
            rows: 24,
            cols: 80,
            pixel_width: 0,
            pixel_height: 0,
        }) {
            Ok(p) => p,
            Err(e) => {
                eprintln!("Failed to open pty pair: {}", e);
                return;
            }
        };

        let mut cmd = CommandBuilder::new("claude");
        cmd.cwd(&folder);

        let child = match pair.slave.spawn_command(cmd) {
            Ok(c) => c,
            Err(e) => {
                eprintln!("Failed to spawn claude: {}", e);
                return;
            }
        };

        let writer = match pair.master.take_writer() {
            Ok(w) => w,
            Err(e) => {
                eprintln!("Failed to get pty writer: {}", e);
                return;
            }
        };

        {
            let mut map = sessions.lock().unwrap();
            map.insert(id.clone(), Session {
                id: id.clone(),
                name,
                folder,
                status: TaskStatus::Running,
                child: Some(child),
                writer: Some(writer),
                slave: Some(pair.slave),  // keep slave alive for child lifetime
            });
        }

        let logger = SessionLogger::new(&id);

        let mut reader: Box<dyn Read + Send> = match pair.master.try_clone_reader() {
            Ok(r) => r,
            Err(e) => {
                eprintln!("Failed to clone pty reader: {}", e);
                return;
            }
        };

        // Set up idle watcher
        let watcher = IdleWatcher::new();
        let app_idle = app.clone();
        let id_idle = id.clone();
        let sessions_idle = sessions.clone();

        watcher.start(move || {
            {
                let mut map = sessions_idle.lock().unwrap();
                if let Some(session) = map.get_mut(&id_idle) {
                    if session.status == TaskStatus::Running {
                        session.status = TaskStatus::YourTurn;
                        let _ = app_idle.emit("status-change", serde_json::json!({
                            "taskId": id_idle,
                            "status": "your-turn",
                        }));
                    }
                }
            }
        });

        let mut buf = [0u8; 1024];
        let mut clean_exit = false;
        loop {
            match reader.read(&mut buf) {
                Ok(0) => {
                    clean_exit = true;
                    break;
                }
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app.emit("terminal-output", serde_json::json!({
                        "taskId": id,
                        "data": chunk,
                    }));
                    logger.write_chunk(&chunk);

                    watcher.record_activity();

                    // Reset to Running if we were YourTurn
                    {
                        let mut map = sessions.lock().unwrap();
                        if let Some(session) = map.get_mut(&id) {
                            if session.status == TaskStatus::YourTurn {
                                session.status = TaskStatus::Running;
                                let _ = app.emit("status-change", serde_json::json!({
                                    "taskId": id,
                                    "status": "running",
                                }));
                            }
                        }
                    }
                }
                Err(_) => break,
            }
        }

        watcher.stop();

        if clean_exit {
            logger.write_status("your-turn");
        }

        // Process exited
        {
            let mut map = sessions.lock().unwrap();
            if let Some(session) = map.get_mut(&id) {
                session.status = TaskStatus::YourTurn;
            }
        }
        let _ = app.emit("status-change", serde_json::json!({
            "taskId": id,
            "status": "your-turn",
        }));
    });
}
