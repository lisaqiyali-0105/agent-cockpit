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
      <div className="flex-1 overflow-hidden flex flex-col p-6">
        {/* Kanban board and terminal pane go here */}
      </div>
    </div>
  );
}

export default App;
