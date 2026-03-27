export type TaskStatus = 'running' | 'your-turn' | 'complete';

export interface Task {
  id: string;
  name: string;
  folder: string;
  status: TaskStatus;
  createdAt: string;   // ISO string
  lastActivity: string; // ISO string
}

export interface TerminalChunk {
  taskId: string;
  data: string; // raw terminal output (may include ANSI codes)
}

export interface StatusChange {
  taskId: string;
  status: TaskStatus;
}
