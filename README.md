# Agent Cockpit

Run multiple Claude agents in parallel. See them all on a kanban board. Know instantly which one needs you.

Built for non-technical knowledge workers — PMs, operators, anyone using Claude Code for real work.

## Install

**Option 1: Download DMG**
1. Download `Agent Cockpit.dmg` from the [Releases](../../releases) page
2. Open DMG → drag to Applications
3. Launch from your dock

**Option 2: Build from source**

Prerequisites: [Rust](https://rustup.rs/) and [Node.js](https://nodejs.org/) (v18+)

```bash
git clone https://github.com/YOUR_USERNAME/agent-cockpit
cd agent-cockpit
npm install
npm run tauri build
```

## How to use

1. Click **+ New Task** in the top bar
2. Name your task — pick a folder if needed (defaults to ~/Claude/)
3. Hit **Start Task →** — Claude starts immediately in the terminal pane
4. Watch the kanban board — cards move automatically between columns
5. When a card shows **⚠️ Your Turn**, click it and reply in the terminal

**To keep sessions alive: minimize the app, don't quit it.**

## Columns

| Column | Meaning |
|--------|---------|
| 🤖 Running | Claude is working |
| ⚠️ Your Turn | Claude stopped — your move |
| ✓ Complete | You marked it done |
