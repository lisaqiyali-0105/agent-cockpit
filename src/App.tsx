import React, { useState } from 'react';
import { TopBar } from './components/TopBar';
import { KanbanBoard } from './components/KanbanBoard';
import { useTaskStore } from './store/tasks';

function App() {
  const [isDark, setIsDark] = useState(false);
  const [showNewTask, setShowNewTask] = useState(false);
  const { selectedTaskId } = useTaskStore();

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
      <div className="flex-1 overflow-hidden flex flex-col">
        <div className={`p-6 overflow-hidden ${selectedTaskId ? 'h-1/2' : 'flex-1'}`}>
          <KanbanBoard />
        </div>
      </div>
    </div>
  );
}

export default App;
