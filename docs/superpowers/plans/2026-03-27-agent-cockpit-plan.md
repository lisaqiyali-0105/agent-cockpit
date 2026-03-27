# Agent Cockpit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a native macOS desktop app (Tauri) that lets non-technical users run multiple Claude agents in parallel, tracked on a kanban board with embedded terminals.

**Architecture:** Tauri v2 app with a React + Tailwind frontend and a Rust backend. The Rust layer spawns Claude CLI processes via portable-pty and streams output to the frontend over Tauri's IPC event system. A status watcher on the Rust side detects idle output and emits state transitions. All session state lives in memory; JSONL logs on disk are the source of truth.

**Tech Stack:** Tauri 2, React 18, TypeScript, Tailwind CSS v3, Zustand, xterm.js, portable-pty (Rust), serde_json

---

## File Structure

```
agent-cockpit/
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   └── src/
│       ├── main.rs          # Tauri entry point, command registration
│       ├── pty.rs           # portable-pty: spawn + stream Claude processes
│       ├── session.rs       # Session state: task map, status transitions
│       ├── watcher.rs       # Output idle detection → Your Turn transitions
│       └── logger.rs        # JSONL log file writer
├── src/
│   ├── main.tsx             # React entry point
│   ├── App.tsx              # Root: layout, theme provider
│   ├── types.ts             # Shared TypeScript types
│   ├── store/
│   │   └── tasks.ts         # Zustand store: task state + actions
│   └── components/
│       ├── TopBar.tsx       # App header + New Task button + theme toggle
│       ├── KanbanBoard.tsx  # Three-column kanban layout
│       ├── TaskCard.tsx     # Individual task card
│       ├── TerminalPane.tsx # xterm.js terminal + reply input
│       └── NewTaskModal.tsx # Task creation modal
├── src/index.css            # Tailwind base styles + CSS variables for theme
├── package.json
├── vite.config.ts
└── docs/
    └── superpowers/
        ├── specs/
        └── plans/
```

---

## Phase 1: Project Scaffold

### Task 1: Initialize Tauri + React project

**Files:**
- Create: `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `vite.config.ts`

- [ ] **Step 1: Scaffold the project**

Run from `~/Claude/`:
```bash
npm create tauri-app@latest agent-cockpit -- --frontend-template react-ts --manager npm
cd agent-cockpit
npm install
```

- [ ] **Step 2: Verify it runs**

```bash
npm run tauri dev
```
Expected: A blank Tauri window opens with "Welcome to Tauri + React" content.

- [ ] **Step 3: Install frontend dependencies**

```bash
npm install zustand @xterm/xterm @xterm/addon-fit @xterm/xterm/css/xterm.css
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
```

- [ ] **Step 4: Configure Tailwind**

Replace `tailwind.config.js` content:
```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        amber: {
          500: '#F59E0B',
          600: '#D97706',
        },
      },
    },
  },
  plugins: [],
}
```

- [ ] **Step 5: Add Tailwind to CSS**

Replace `src/index.css`:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --bg-primary: #ffffff;
  --bg-secondary: #f8fafc;
  --border: #e2e8f0;
  --text-primary: #0f172a;
  --text-secondary: #64748b;
}

.dark {
  --bg-primary: #0f172a;
  --bg-secondary: #1e293b;
  --border: #334155;
  --text-primary: #f1f5f9;
  --text-secondary: #94a3b8;
}
```

- [ ] **Step 6: Add portable-pty to Rust dependencies**

Edit `src-tauri/Cargo.toml` — add to `[dependencies]`:
```toml
portable-pty = "0.8"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tokio = { version = "1", features = ["full"] }
uuid = { version = "1", features = ["v4"] }
chrono = { version = "0.4", features = ["serde"] }
```

- [ ] **Step 7: Commit**

```bash
git init
git add .
git commit -m "feat: scaffold Tauri + React project"
```

---

### Task 2: Define shared types

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: Write types**

Create `src/types.ts`:
```typescript
export type TaskStatus = 'running' | 'your-turn' | 'complete';

export interface Task {
  id: string;
  name: string;
  folder: string;
  status: TaskStatus;
  createdAt: string;   // ISO string
  lastActivity: string; // ISO string
}

export interface TerminalChunk {
  taskId: string;
  data: string; // raw terminal output (may include ANSI codes)
}

export interface StatusChange {
  taskId: string;
  status: TaskStatus;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types.ts
git commit -m "feat: add shared TypeScript types"
```

---

### Task 3: Zustand task store

**Files:**
- Create: `src/store/tasks.ts`

- [ ] **Step 1: Write the store**

Create `src/store/tasks.ts`:
```typescript
import { create } from 'zustand';
import { Task, TaskStatus } from '../types';

interface TaskStore {
  tasks: Task[];
  selectedTaskId: string | null;
  addTask: (name: string, folder: string, id: string) => void;
  updateStatus: (id: string, status: TaskStatus) => void;
  markComplete: (id: string) => void;
  selectTask: (id: string | null) => void;
  tasksByStatus: (status: TaskStatus) => Task[];
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: [],
  selectedTaskId: null,

  addTask: (name, folder, id) => {
    const task: Task = {
      id,
      name,
      folder,
      status: 'running',
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
    };
    set(state => ({ tasks: [...state.tasks, task] }));
  },

  updateStatus: (id, status) => {
    set(state => ({
      tasks: state.tasks.map(t =>
        t.id === id ? { ...t, status, lastActivity: new Date().toISOString() } : t
      ),
    }));
  },

  markComplete: (id) => {
    get().updateStatus(id, 'complete');
  },

  selectTask: (id) => {
    set({ selectedTaskId: id });
  },

  tasksByStatus: (status) => {
    return get().tasks.filter(t => t.status === status);
  },
}));
```

- [ ] **Step 2: Commit**

```bash
git add src/store/tasks.ts
git commit -m "feat: add Zustand task store"
```

---

## Phase 2: Kanban UI

### Task 4: TopBar component

**Files:**
- Create: `src/components/TopBar.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write TopBar**

Create `src/components/TopBar.tsx`:
```tsx
import React from 'react';

interface TopBarProps {
  onNewTask: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export function TopBar({ onNewTask, isDark, onToggleTheme }: TopBarProps) {
  return (
    <div className="flex items-center justify-between px-6 py-3 border-b border-[var(--border)] bg-[var(--bg-primary)]">
      <span className="font-bold text-[var(--text-primary)] text-base tracking-tight">
        🚀 Agent Cockpit
      </span>
      <div className="flex items-center gap-3">
        <button
          onClick={onNewTask}
          className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg transition-colors"
        >
          + New Task
        </button>
        <button
          onClick={onToggleTheme}
          className="text-lg"
          title="Toggle theme"
        >
          {isDark ? '☀️' : '🌙'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire TopBar into App.tsx**

Replace `src/App.tsx`:
```tsx
import React, { useState } from 'react';
import { TopBar } from './components/TopBar';

function App() {
  const [isDark, setIsDark] = useState(false);
  const [showNewTask, setShowNewTask] = useState(false);

  const toggleTheme = () => {
    setIsDark(prev => {
      document.documentElement.classList.toggle('dark', !prev);
      return !prev;
    });
  };

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-secondary)] text-[var(--text-primary)]">
      <TopBar
        onNewTask={() => setShowNewTask(true)}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
      <div className="flex-1 p-6">
        {/* Kanban board goes here */}
      </div>
    </div>
  );
}

export default App;
```

- [ ] **Step 3: Run and verify**

```bash
npm run tauri dev
```
Expected: Window shows top bar with "🚀 Agent Cockpit", "+ New Task" button in amber, and theme toggle. Toggle switches between light/dark.

- [ ] **Step 4: Commit**

```bash
git add src/components/TopBar.tsx src/App.tsx
git commit -m "feat: add TopBar with theme toggle"
```

---

### Task 5: TaskCard component

**Files:**
- Create: `src/components/TaskCard.tsx`

- [ ] **Step 1: Write TaskCard**

Create `src/components/TaskCard.tsx`:
```tsx
import React from 'react';
import { Task } from '../types';

interface TaskCardProps {
  task: Task;
  isSelected: boolean;
  onClick: () => void;
  onMarkComplete: () => void;
}

const statusBorderColor: Record<Task['status'], string> = {
  'running': 'border-l-slate-400',
  'your-turn': 'border-l-amber-500',
  'complete': 'border-l-green-500',
};

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

export function TaskCard({ task, isSelected, onClick, onMarkComplete }: TaskCardProps) {
  return (
    <div
      onClick={onClick}
      className={`
        border-l-4 ${statusBorderColor[task.status]}
        bg-[var(--bg-primary)] rounded-lg p-3 cursor-pointer
        ${isSelected ? 'ring-2 ring-amber-500' : 'hover:shadow-sm'}
        transition-all
      `}
    >
      <div className="font-semibold text-sm text-[var(--text-primary)] mb-1 truncate">
        {task.name}
      </div>
      <div className="text-xs text-[var(--text-secondary)] truncate mb-2">
        {task.folder}
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--text-secondary)]">
          {timeAgo(task.lastActivity)}
        </span>
        {task.status === 'your-turn' && (
          <span className="text-xs font-semibold text-amber-500">Needs you</span>
        )}
        {task.status !== 'complete' && (
          <button
            onClick={e => { e.stopPropagation(); onMarkComplete(); }}
            className="text-xs text-[var(--text-secondary)] hover:text-green-500 transition-colors"
          >
            ✓ Done
          </button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/TaskCard.tsx
git commit -m "feat: add TaskCard component"
```

---

### Task 6: KanbanBoard component

**Files:**
- Create: `src/components/KanbanBoard.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write KanbanBoard**

Create `src/components/KanbanBoard.tsx`:
```tsx
import React from 'react';
import { useTaskStore } from '../store/tasks';
import { TaskCard } from './TaskCard';
import { TaskStatus } from '../types';

const COLUMNS: { status: TaskStatus; label: string; emoji: string }[] = [
  { status: 'running', label: 'Running', emoji: '🤖' },
  { status: 'your-turn', label: 'Your Turn', emoji: '⚠️' },
  { status: 'complete', label: 'Complete', emoji: '✓' },
];

export function KanbanBoard() {
  const { tasks, selectedTaskId, selectTask, markComplete, tasksByStatus } = useTaskStore();

  return (
    <div className="grid grid-cols-3 gap-4 h-full">
      {COLUMNS.map(({ status, label, emoji }) => {
        const columnTasks = tasksByStatus(status);
        return (
          <div key={status} className="flex flex-col gap-2">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
              <span>{emoji}</span>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {label}
              </span>
              <span className="ml-auto text-xs text-[var(--text-secondary)]">
                {columnTasks.length > 0 ? columnTasks.length : ''}
              </span>
            </div>
            <div className="flex flex-col gap-2 overflow-y-auto">
              {columnTasks.map(task => (
                <TaskCard
                  key={task.id}
                  task={task}
                  isSelected={selectedTaskId === task.id}
                  onClick={() => selectTask(task.id)}
                  onMarkComplete={() => markComplete(task.id)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Add KanbanBoard to App.tsx**

Replace the `<div className="flex-1 p-6">` section in `src/App.tsx`:
```tsx
import { KanbanBoard } from './components/KanbanBoard';

// Inside the return, replace the flex-1 div:
<div className="flex-1 overflow-hidden flex flex-col">
  <div className="flex-1 p-6 overflow-hidden">
    <KanbanBoard />
  </div>
</div>
```

- [ ] **Step 3: Add test tasks to verify layout**

Temporarily add to `App.tsx` to verify rendering (remove after):
```tsx
import { useTaskStore } from './store/tasks';

// Inside App(), before return:
const { addTask } = useTaskStore();
React.useEffect(() => {
  addTask('Draft Q2 strategy', '~/Documents/strategy', 'test-1');
  addTask('Analyze churn data', '~/Claude/analytics', 'test-2');
  addTask('Write release notes', '~/Claude/product', 'test-3');
}, []);
```

- [ ] **Step 4: Run and verify**

```bash
npm run tauri dev
```
Expected: Three columns with one card each. Cards show task name, folder, time. Selecting a card highlights it in amber. "✓ Done" button on each card moves it to Complete column.

- [ ] **Step 5: Remove test tasks, commit**

Remove the test `useEffect` from App.tsx, then:
```bash
git add src/components/KanbanBoard.tsx src/App.tsx
git commit -m "feat: add KanbanBoard with three columns"
```

---

### Task 7: NewTaskModal component

**Files:**
- Create: `src/components/NewTaskModal.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write NewTaskModal**

Create `src/components/NewTaskModal.tsx`:
```tsx
import React, { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';

interface NewTaskModalProps {
  onClose: () => void;
  onSubmit: (name: string, folder: string) => void;
}

const DEFAULT_FOLDER = '~/Claude/';

export function NewTaskModal({ onClose, onSubmit }: NewTaskModalProps) {
  const [name, setName] = useState('');
  const [folder, setFolder] = useState(DEFAULT_FOLDER);

  const handleBrowse = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected && typeof selected === 'string') {
      setFolder(selected);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim(), folder);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-[var(--bg-primary)] rounded-xl p-6 w-96 shadow-xl border border-[var(--border)]">
        <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">New Task</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            autoFocus
            type="text"
            placeholder="What are you working on?"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)] truncate flex-1">📁 {folder}</span>
            <button
              type="button"
              onClick={handleBrowse}
              className="text-xs text-amber-500 hover:underline shrink-0"
            >
              Change folder
            </button>
          </div>
          <div className="flex gap-2 justify-end mt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Start Task →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Install Tauri dialog plugin**

```bash
npm install @tauri-apps/plugin-dialog
```

Add to `src-tauri/Cargo.toml`:
```toml
tauri-plugin-dialog = "2"
```

Add to `src-tauri/src/main.rs` in the builder chain:
```rust
.plugin(tauri_plugin_dialog::init())
```

Add to `src-tauri/tauri.conf.json` under `plugins`:
```json
"dialog": {}
```

- [ ] **Step 3: Wire modal into App.tsx**

Add to imports in `src/App.tsx`:
```tsx
import { NewTaskModal } from './components/NewTaskModal';
import { useTaskStore } from './store/tasks';
```

Add inside `App()`:
```tsx
const { addTask } = useTaskStore();

const handleCreateTask = (name: string, folder: string) => {
  const id = crypto.randomUUID();
  addTask(name, folder, id);
  // Task creation will trigger Claude spawn in Task 10
};
```

Add inside the JSX return, before closing `</div>`:
```tsx
{showNewTask && (
  <NewTaskModal
    onClose={() => setShowNewTask(false)}
    onSubmit={handleCreateTask}
  />
)}
```

- [ ] **Step 4: Run and verify**

```bash
npm run tauri dev
```
Expected: Click "+ New Task" → modal opens. Type a name → "Start Task →" enables. Click "Change folder" → OS file picker opens. Submit → card appears in Running column.

- [ ] **Step 5: Commit**

```bash
git add src/components/NewTaskModal.tsx src/App.tsx src-tauri/
git commit -m "feat: add NewTaskModal with folder picker"
```

---

## Phase 3: Rust Backend — Process Management

### Task 8: Session state in Rust

**Files:**
- Create: `src-tauri/src/session.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Write session.rs**

Create `src-tauri/src/session.rs`:
```rust
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use portable_pty::Child;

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
    pub child: Option<Box<dyn Child + Send>>,
}

pub type SessionMap = Arc<Mutex<HashMap<String, Session>>>;

pub fn new_session_map() -> SessionMap {
    Arc::new(Mutex::new(HashMap::new()))
}
```

- [ ] **Step 2: Register SessionMap as Tauri state**

In `src-tauri/src/main.rs`, update the builder:
```rust
mod session;
use session::new_session_map;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(new_session_map())
        .invoke_handler(tauri::generate_handler![])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: Verify it compiles**

```bash
cd src-tauri && cargo check
```
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/session.rs src-tauri/src/main.rs
git commit -m "feat: add Rust session state management"
```

---

### Task 9: Spawn Claude process via portable-pty

**Files:**
- Create: `src-tauri/src/pty.rs`
- Modify: `src-tauri/src/main.rs`

- [ ] **Step 1: Write pty.rs**

Create `src-tauri/src/pty.rs`:
```rust
use portable_pty::{CommandBuilder, PtySize, native_open_pty_pair};
use std::io::{BufReader, Read};
use tauri::{AppHandle, Emitter};
use crate::session::{Session, SessionMap, TaskStatus};

pub fn spawn_claude(
    app: AppHandle,
    sessions: SessionMap,
    id: String,
    name: String,
    folder: String,
) {
    std::thread::spawn(move || {
        let pair = native_open_pty_pair(
            PtySize { rows: 24, cols: 80, pixel_width: 0, pixel_height: 0 },
            Default::default(),
        ).expect("failed to open pty pair");

        let mut cmd = CommandBuilder::new("claude");
        cmd.cwd(&folder);

        let child = pair.slave.spawn_command(cmd)
            .expect("failed to spawn claude");

        {
            let mut map = sessions.lock().unwrap();
            map.insert(id.clone(), Session {
                id: id.clone(),
                name,
                folder,
                status: TaskStatus::Running,
                child: Some(child),
                writer: None, // populated in Task 11
            });
        }

        let mut reader = pair.master.try_clone_reader()
            .expect("failed to clone pty reader");

        let mut buf = [0u8; 1024];
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break, // EOF — process exited
                Ok(n) => {
                    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
                    let _ = app.emit("terminal-output", serde_json::json!({
                        "taskId": id,
                        "data": chunk,
                    }));
                }
                Err(_) => break,
            }
        }

        // Process exited — mark Your Turn so user sees it stopped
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
```

- [ ] **Step 2: Add `create_task` Tauri command**

In `src-tauri/src/main.rs`:
```rust
mod session;
mod pty;

use session::{SessionMap, new_session_map};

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

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(new_session_map())
        .invoke_handler(tauri::generate_handler![create_task])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: Verify it compiles**

```bash
cd src-tauri && cargo check
```
Expected: No errors.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/pty.rs src-tauri/src/main.rs
git commit -m "feat: spawn Claude CLI process via portable-pty"
```

---

## Phase 4: Terminal Pane + IPC

### Task 10: Wire task creation to Rust via IPC

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Call `create_task` Tauri command on task creation**

Add to imports in `src/App.tsx`:
```tsx
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { StatusChange } from './types';
```

Update `handleCreateTask` in `src/App.tsx`:
```tsx
const handleCreateTask = async (name: string, folder: string) => {
  const id = crypto.randomUUID();
  addTask(name, folder, id);
  await invoke('create_task', { id, name, folder });
};
```

- [ ] **Step 2: Listen for status-change events**

Add inside `App()` component:
```tsx
const { updateStatus } = useTaskStore();

React.useEffect(() => {
  const unlisten = listen<StatusChange>('status-change', event => {
    updateStatus(event.payload.taskId, event.payload.status);
  });
  return () => { unlisten.then(f => f()); };
}, []);
```

- [ ] **Step 3: Commit**

```bash
git add src/App.tsx
git commit -m "feat: wire task creation to Rust via Tauri IPC"
```

---

### Task 11: TerminalPane component

**Files:**
- Create: `src/components/TerminalPane.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write TerminalPane**

Create `src/components/TerminalPane.tsx`:
```tsx
import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { TerminalChunk } from '../types';
import '@xterm/xterm/css/xterm.css';

interface TerminalPaneProps {
  taskId: string;
  isDark: boolean;
}

export function TerminalPane({ taskId, isDark }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [reply, setReply] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      theme: isDark
        ? { background: '#0f172a', foreground: '#f1f5f9' }
        : { background: '#f8fafc', foreground: '#0f172a' },
      fontSize: 13,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      cursorBlink: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    terminalRef.current = term;
    fitAddonRef.current = fitAddon;

    const unlisten = listen<TerminalChunk>('terminal-output', event => {
      if (event.payload.taskId === taskId) {
        term.write(event.payload.data);
      }
    });

    const observer = new ResizeObserver(() => fitAddon.fit());
    observer.observe(containerRef.current);

    return () => {
      unlisten.then(f => f());
      observer.disconnect();
      term.dispose();
    };
  }, [taskId, isDark]);

  const handleSendReply = async () => {
    if (!reply.trim()) return;
    await invoke('send_input', { taskId, input: reply + '\n' });
    setReply('');
  };

  return (
    <div className="flex flex-col h-full border-t border-[var(--border)]">
      <div ref={containerRef} className="flex-1 p-2" />
      <div className="flex items-center gap-2 p-3 border-t border-[var(--border)] bg-[var(--bg-primary)]">
        <input
          type="text"
          value={reply}
          onChange={e => setReply(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSendReply()}
          placeholder="Reply to Claude..."
          className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        <button
          onClick={handleSendReply}
          className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add `send_input` Tauri command**

Add to `src-tauri/src/pty.rs` — store master writer in session:

Update `session.rs` to include the writer:
```rust
use portable_pty::MasterPty;

pub struct Session {
    pub id: String,
    pub name: String,
    pub folder: String,
    pub status: TaskStatus,
    pub child: Option<Box<dyn portable_pty::Child + Send>>,
    pub writer: Option<Box<dyn std::io::Write + Send>>,
}
```

Update `pty.rs` to store the writer after spawning:
```rust
// After spawning child, before reading loop:
let writer = pair.master.take_writer().expect("failed to get writer");
{
    let mut map = sessions.lock().unwrap();
    if let Some(session) = map.get_mut(&id) {
        session.writer = Some(writer);
    }
}
```

Add `send_input` command to `main.rs`:
```rust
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
```

Add `use std::io::Write;` at top of `main.rs`.

Register in `generate_handler!`:
```rust
.invoke_handler(tauri::generate_handler![create_task, send_input])
```

- [ ] **Step 3: Add TerminalPane to App.tsx**

Add the import:
```tsx
import { TerminalPane } from './components/TerminalPane';
```

Update the main layout in `App.tsx` to show TerminalPane below kanban when a task is selected:
```tsx
const { selectedTaskId } = useTaskStore();

// Replace the flex-1 div:
<div className="flex-1 overflow-hidden flex flex-col">
  <div className={`p-6 overflow-hidden ${selectedTaskId ? 'h-1/2' : 'flex-1'}`}>
    <KanbanBoard />
  </div>
  {selectedTaskId && (
    <div className="h-1/2">
      <TerminalPane taskId={selectedTaskId} isDark={isDark} />
    </div>
  )}
</div>
```

- [ ] **Step 4: Verify it compiles**

```bash
cd src-tauri && cargo check
npm run tauri dev
```
Expected: Create a task → card appears → click card → terminal pane appears at bottom. Terminal shows Claude's output. Reply box accepts input.

- [ ] **Step 5: Commit**

```bash
git add src/components/TerminalPane.tsx src/App.tsx src-tauri/src/
git commit -m "feat: add TerminalPane with live output and reply input"
```

---

## Phase 5: Status Watcher

### Task 12: Idle detection → Your Turn

**Files:**
- Create: `src-tauri/src/watcher.rs`
- Modify: `src-tauri/src/pty.rs`

- [ ] **Step 1: Write watcher.rs**

Create `src-tauri/src/watcher.rs`:
```rust
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

/// Watches for output idle periods and fires a callback when Claude goes quiet.
/// "Quiet" = no output for IDLE_THRESHOLD seconds after having been active.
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

    /// Call this every time a chunk of output arrives.
    pub fn record_activity(&self) {
        *self.last_activity.lock().unwrap() = Some(Instant::now());
    }

    /// Start background thread. Calls `on_idle` when output goes quiet.
    /// Returns a handle — drop it to stop watching.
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
                    // Reset so we don't fire repeatedly
                    *last.lock().unwrap() = None;
                }
            }
        });
    }

    pub fn stop(&self) {
        *self.active.lock().unwrap() = false;
    }
}
```

- [ ] **Step 2: Integrate watcher into pty.rs**

In `pty.rs`, update the spawn function to use IdleWatcher:
```rust
use crate::watcher::IdleWatcher;

// Inside spawn_claude, after spawning child:
let watcher = IdleWatcher::new();
let app_clone = app.clone();
let id_clone = id.clone();
let sessions_clone = sessions.clone();

watcher.start(move || {
    // Move card to Your Turn
    {
        let mut map = sessions_clone.lock().unwrap();
        if let Some(session) = map.get_mut(&id_clone) {
            if session.status == TaskStatus::Running {
                session.status = TaskStatus::YourTurn;
            }
        }
    }
    let _ = app_clone.emit("status-change", serde_json::json!({
        "taskId": id_clone,
        "status": "your-turn",
    }));
});

// In the read loop, record activity on each chunk:
Ok(n) => {
    let chunk = String::from_utf8_lossy(&buf[..n]).to_string();
    watcher.record_activity();

    // Reset to Running if we were in Your Turn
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

    let _ = app.emit("terminal-output", serde_json::json!({
        "taskId": id,
        "data": chunk,
    }));
}
```

- [ ] **Step 3: Register watcher module in main.rs**

```rust
mod watcher;
```

- [ ] **Step 4: Verify it compiles**

```bash
cd src-tauri && cargo check
```
Expected: No errors.

- [ ] **Step 5: Test end to end**

```bash
npm run tauri dev
```
Expected: Create a task → Running. When Claude stops outputting for 2 seconds → card moves to Your Turn. Type a reply → card moves back to Running.

- [ ] **Step 6: Commit**

```bash
git add src-tauri/src/watcher.rs src-tauri/src/pty.rs src-tauri/src/main.rs
git commit -m "feat: idle watcher auto-moves cards to Your Turn"
```

---

### Task 13: macOS dock badge

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Update dock badge on status changes**

Add to `src/App.tsx` — update the status-change listener to also set the dock badge:
```tsx
import { invoke } from '@tauri-apps/api/core';

// Inside the status-change listener effect:
listen<StatusChange>('status-change', event => {
  updateStatus(event.payload.taskId, event.payload.status);

  // Count Your Turn tasks and update dock badge
  const yourTurnCount = useTaskStore.getState().tasksByStatus('your-turn').length;
  invoke('set_badge', { count: yourTurnCount });
});
```

- [ ] **Step 2: Add `set_badge` Tauri command**

Add to `src-tauri/src/main.rs`:
```rust
#[tauri::command]
fn set_badge(app: tauri::AppHandle, count: u32) {
    use tauri::Manager;
    let _ = app.tray_handle(); // no-op, just ensure app handle is used
    // macOS badge via NSApp
    #[cfg(target_os = "macos")]
    {
        let label = if count > 0 { count.to_string() } else { String::new() };
        let _ = app.get_window("main").map(|w| {
            w.app_handle().emit("badge-update", count).ok();
        });
        // Use objc to set dock badge
        unsafe {
            use objc::runtime::Object;
            use objc::{msg_send, sel, sel_impl, class};
            let app: *mut Object = msg_send![class!(NSApplication), sharedApplication];
            let dock_tile: *mut Object = msg_send![app, dockTile];
            let label_str = if label.is_empty() {
                std::ptr::null::<Object>() as *mut Object
            } else {
                let ns_string: *mut Object = msg_send![class!(NSString), stringWithUTF8String: label.as_ptr()];
                ns_string
            };
            let _: () = msg_send![dock_tile, setBadgeLabel: label_str];
            let _: () = msg_send![dock_tile, display];
        }
    }
}
```

Add `objc` to `Cargo.toml`:
```toml
[target.'cfg(target_os = "macos")'.dependencies]
objc = "0.2"
```

Register in `generate_handler!`:
```rust
.invoke_handler(tauri::generate_handler![create_task, send_input, set_badge])
```

- [ ] **Step 3: Verify it compiles and badge shows**

```bash
cd src-tauri && cargo check
npm run tauri dev
```
Expected: When a task moves to Your Turn, the dock icon shows a badge count.

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx src-tauri/src/main.rs src-tauri/Cargo.toml
git commit -m "feat: dock badge shows Your Turn count"
```

---

## Phase 6: Persistence + Distribution

### Task 14: JSONL session logging

**Files:**
- Create: `src-tauri/src/logger.rs`
- Modify: `src-tauri/src/pty.rs`

- [ ] **Step 1: Write logger.rs**

Create `src-tauri/src/logger.rs`:
```rust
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
        let path = log_dir.join(format!("{}.jsonl", task_id));
        Self { path }
    }

    pub fn write_chunk(&self, data: &str) {
        let entry = serde_json::json!({
            "ts": Utc::now().to_rfc3339(),
            "type": "output",
            "data": data,
        });
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&self.path) {
            let _ = writeln!(file, "{}", entry);
        }
    }

    pub fn write_status(&self, status: &str) {
        let entry = serde_json::json!({
            "ts": Utc::now().to_rfc3339(),
            "type": "status",
            "status": status,
        });
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(&self.path) {
            let _ = writeln!(file, "{}", entry);
        }
    }
}
```

Add `dirs` to `Cargo.toml`:
```toml
dirs = "5"
```

- [ ] **Step 2: Integrate logger into pty.rs**

```rust
use crate::logger::SessionLogger;

// In spawn_claude, after setting up watcher:
let logger = SessionLogger::new(&id);

// In the read loop, after recording activity:
logger.write_chunk(&chunk);

// In the idle callback:
logger.write_status("your-turn");
```

- [ ] **Step 3: Register logger module**

Add to `main.rs`:
```rust
mod logger;
```

- [ ] **Step 4: Verify it compiles**

```bash
cd src-tauri && cargo check
```
Expected: No errors. After running a task, check `~/.agent-cockpit/logs/` for JSONL files.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/logger.rs src-tauri/src/pty.rs src-tauri/src/main.rs src-tauri/Cargo.toml
git commit -m "feat: JSONL session logging to ~/.agent-cockpit/logs/"
```

---

### Task 15: DMG build + README

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Create: `README.md`

- [ ] **Step 1: Configure DMG build**

Update `src-tauri/tauri.conf.json` — add under `bundle`:
```json
"bundle": {
  "active": true,
  "targets": ["dmg", "app"],
  "identifier": "com.agentcockpit.app",
  "icon": ["icons/icon.png"],
  "macOS": {
    "dmg": {
      "background": null,
      "windowSize": { "width": 660, "height": 400 }
    }
  }
}
```

- [ ] **Step 2: Add app icon placeholder**

```bash
mkdir -p src-tauri/icons
# Use a placeholder — replace with real icon before launch
curl -o src-tauri/icons/icon.png "https://placehold.co/512x512/D97706/ffffff?text=AC"
```

- [ ] **Step 3: Build the DMG**

```bash
npm run tauri build
```
Expected: `src-tauri/target/release/bundle/dmg/Agent Cockpit_*.dmg` created.

- [ ] **Step 4: Write README**

Create `README.md`:
```markdown
# Agent Cockpit

Run multiple Claude agents in parallel. See them all on a kanban board. Know instantly which one needs you.

Built for non-technical knowledge workers — PMs, operators, anyone using Claude Code for real work.

## Install

**Option 1: Download DMG**
1. Download `Agent Cockpit.dmg` from [Releases](./releases)
2. Open DMG → drag to Applications
3. Launch from your dock

**Option 2: Build from source**
```bash
git clone https://github.com/your-username/agent-cockpit
cd agent-cockpit
npm install
npm run tauri build
```

## How to use

1. Click **+ New Task**
2. Name your task and pick a folder
3. Hit **Start Task** — Claude starts immediately
4. Watch the kanban board — cards move automatically
5. When a card shows **Your Turn**, click it and reply in the terminal pane

## Keep sessions alive: minimize the app, don't quit it.
```

- [ ] **Step 5: Commit**

```bash
git add src-tauri/tauri.conf.json README.md
git commit -m "feat: DMG build config and README"
```

---

### Task 16: GitHub release

- [ ] **Step 1: Push to GitHub**

```bash
git remote add origin https://github.com/YOUR_USERNAME/agent-cockpit.git
git push -u origin main
```

- [ ] **Step 2: Tag the release**

```bash
git tag v0.1.0
git push origin v0.1.0
```

- [ ] **Step 3: Upload DMG to GitHub Releases**

Go to github.com/YOUR_USERNAME/agent-cockpit/releases/new, select tag v0.1.0, upload the `.dmg` file from `src-tauri/target/release/bundle/dmg/`.

---

## Success Checklist

- [ ] App launches and shows kanban board in < 2 seconds
- [ ] Creating a task spawns a real Claude process
- [ ] Terminal pane shows live Claude output
- [ ] Cards auto-move to Your Turn when Claude goes idle
- [ ] Cards move back to Running when Claude resumes
- [ ] Sending a reply from the terminal pane reaches Claude
- [ ] User can manually mark tasks Complete
- [ ] Light/dark mode toggle works
- [ ] Dock badge shows Your Turn count
- [ ] Sessions survive app minimize
- [ ] JSONL logs appear in `~/.agent-cockpit/logs/`
- [ ] DMG installs and opens cleanly
