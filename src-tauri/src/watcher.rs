use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

pub struct IdleWatcher {
    last_activity: Arc<Mutex<Option<Instant>>>,
    active: Arc<Mutex<bool>>,
}

const IDLE_THRESHOLD: Duration = Duration::from_secs(2);

impl IdleWatcher {
    pub fn new() -> Self {
        Self {
            last_activity: Arc::new(Mutex::new(None)),
            active: Arc::new(Mutex::new(true)),
        }
    }

    pub fn record_activity(&self) {
        *self.last_activity.lock().unwrap() = Some(Instant::now());
    }

    pub fn start<F: Fn() + Send + 'static>(&self, on_idle: F) {
        let last = Arc::clone(&self.last_activity);
        let active = Arc::clone(&self.active);

        std::thread::spawn(move || {
            loop {
                std::thread::sleep(Duration::from_millis(500));
                if !*active.lock().unwrap() { break; }

                let idle = {
                    let guard = last.lock().unwrap();
                    guard.map(|t| t.elapsed() >= IDLE_THRESHOLD).unwrap_or(false)
                };

                if idle {
                    on_idle();
                    *last.lock().unwrap() = None;
                }
            }
        });
    }

    pub fn stop(&self) {
        *self.active.lock().unwrap() = false;
    }
}
