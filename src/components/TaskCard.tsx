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
