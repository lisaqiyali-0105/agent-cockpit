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
