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
  const { selectedTaskId, selectTask, markComplete, tasksByStatus } = useTaskStore();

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
              {columnTasks.length > 0 && (
                <span className="ml-auto text-xs text-[var(--text-secondary)]">
                  {columnTasks.length}
                </span>
              )}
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
