import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { KanbanBoard } from './components/KanbanBoard';
import { NewTaskModal } from './components/NewTaskModal';
import { useTaskStore } from './store/tasks';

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

  const handleCreateTask = (name: string, folder: string) => {
    const id = crypto.randomUUID();
    addTask(name, folder, id);
    // Claude process will be spawned in Task 10 (IPC wiring)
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
