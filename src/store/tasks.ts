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
