# Agent Cockpit — Design Spec
**Date:** 2026-03-27
**Status:** Approved

---

## Problem

Non-technical knowledge workers (PMs, operators, anyone using Claude Code for work) run multiple Claude sessions simultaneously and lose track of them. The current experience — multiple terminal tabs — has three core pain points:

1. **Visibility** — no way to see all running tasks at once; work gets buried in threads
2. **Bottleneck** — no way to know which agent needs your input right now
3. **Persistence** — can't close or step away from the laptop while agents are running

Existing tools like agent-navigator solve this for developers but use developer concepts (git worktrees, terminals as primary UI) that don't map to how non-technical users think about their work.

---

## Solution

A native macOS desktop app — **Agent Cockpit** — that lets non-technical users run multiple Claude agents in parallel, see their status at a glance on a kanban board, and respond to whichever one needs them next.

---

## Users

PMs and non-technical knowledge workers who use Claude Code for work tasks (writing, analysis, research, strategy). Not developers. No assumed knowledge of git, terminals, or CLI tools.

---

## Architecture

```
YOU
 │  create task · pick folder · type prompt
 ▼
AGENT COCKPIT (Tauri desktop app)
 ├── React UI (kanban board + terminal pane)
 ├── Status Watcher (reads Claude output, moves cards)
 └── Tauri Rust backend (spawns processes via portable-pty)
 │
 ▼  spawns one Claude CLI process per task
┌──────────┐  ┌──────────┐  ┌──────────┐
│ Claude 1 │  │ Claude 2 │  │ Claude 3 │
│ ~/docs/  │  │ ~/Claude/│  │ ~/Claude/│
└──────────┘  └──────────┘  └──────────┘
 │
 ▼  saves JSONL logs to disk
Log Files (session history, source of truth)
```

**Stack:**
- Frontend: React + Tailwind CSS
- Desktop shell: Tauri (Rust)
- Terminal engine: portable-pty (Rust library)
- State: in-memory + JSONL log files on disk (no database)
- Webview: macOS built-in (WebKit) — no bundled Chromium

---

## Core UI

### Main Window: Kanban Board

Three columns across the top:

| 🤖 Running | ⚠️ Your Turn | ✓ Complete |
|---|---|---|
| Claude is working | Claude stopped — your move | You marked it done |

Each task is a card showing: task name, folder path, time since last update.

Clicking a card opens the terminal pane at the bottom of the window.

### Terminal Pane (bottom)

Shows live Claude output for the selected task. Includes a reply input box so you can respond without switching context. Can be expanded to full screen.

### Top Bar

App name · **+ New Task** button · Light/Dark mode toggle

---

## Task Creation

Click **+ New Task** → single-field modal:

1. **Task name** — "What are you working on?" (required)
2. **Folder** — defaults to `~/Claude/`, quiet "Change folder" link to browse
3. Hit **Start Task →** — card appears in Running, terminal pane opens, Claude prompts for instructions

The user types their first prompt directly in the terminal pane. No separate "what do you want Claude to do?" step.

---

## Status Detection

The Status Watcher reads Claude's output stream and moves cards automatically:

- Claude is generating text → **Running**
- Claude stopped, asked a question, or is waiting → **Your Turn**
- **Complete is never set automatically** — the user right-clicks a card and marks it done, or drags it to Complete

This handles the multi-phase task pattern: Claude finishing a phase looks identical to Claude waiting for input. Both land in **Your Turn** so the user decides whether to continue or close.

When cards move to **Your Turn**, the macOS dock icon shows a badge count.

---

## Persistence

Sessions survive as long as the app is open (minimized is fine). All Claude processes keep running in the background.

When the app is quit, sessions end and Claude stops. Logs are saved to disk. On next open, the app shows the last session's history but tasks do not auto-resume.

**The solution to "can't close my laptop":** minimize the app, don't quit it.

Full session resumption after quit (background daemon) is deferred to v2.

---

## Appearance

- Light mode and dark mode, toggled from the top bar
- Amber accent color (#D97706 / #F59E0B)
- Clean, minimal UI — task-manager feel, not developer tool feel

---

## Distribution

- **GitHub repo** — open source, public
- **DMG download** — drag to Applications, zero setup (primary path for non-technical users)
- **Skill install** — `claude mcp install agent-cockpit` for Claude Code users

App size target: ~10MB (Tauri, no bundled browser).

---

## Out of Scope for v1

- Picking up existing Claude sessions already running in other tabs
- Session resumption after app quit (background daemon)
- Windows / Linux support
- Mobile
- Cloud sync

---

## Success Criteria

- A non-technical PM can install the app, create a task, and have Claude working within 2 minutes — no terminal knowledge required
- The kanban board correctly reflects task state without manual updates
- Running 4+ simultaneous Claude agents does not degrade performance
- Light and dark mode both look polished
