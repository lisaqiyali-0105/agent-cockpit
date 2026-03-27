import React, { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { TopBar } from './components/TopBar';
import { KanbanBoard } from './components/KanbanBoard';
import { NewTaskModal } from './components/NewTaskModal';
import { TerminalPane } from './components/TerminalPane';
import { useTaskStore } from './store/tasks';
import { StatusChange } from './types';

function App() {
  const [isDark, setIsDark] = useState(false);
  const [showNewTask, setShowNewTask] = useState(false);
  const { selectedTaskId, addTask } = useTaskStore();

  const toggleTheme = () => {
    setIsDark(prev => {
      document.documentElement.classList.toggle('dark', !prev);
      return !prev;
    });
  };

  // Listen for status changes from Rust
  React.useEffect(() => {
    const unlistenPromise = listen<StatusChange>('status-change', event => {
      useTaskStore.getState().updateStatus(event.payload.taskId, event.payload.status);
      const yourTurnCount = useTaskStore.getState().tasksByStatus('your-turn').length;
      invoke('set_badge', { count: yourTurnCount });
    });
    return () => { unlistenPromise.then(f => f()); };
  }, []); // empty deps — use getState() to avoid stale closure issues

  const handleCreateTask = async (name: string, folder: string) => {
    const id = crypto.randomUUID();
    addTask(name, folder, id);
    await invoke('create_task', { id, name, folder });
  };

  return (
    <div className="h-screen flex flex-col bg-[var(--bg-secondary)] text-[var(--text-primary)]">
      <TopBar
        onNewTask={() => setShowNewTask(true)}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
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
      {showNewTask && (
        <NewTaskModal
          onClose={() => setShowNewTask(false)}
          onSubmit={handleCreateTask}
        />
      )}
    </div>
  );
}

export default App;
