import { useState } from 'react';
import { open } from '@tauri-apps/plugin-dialog';

interface NewTaskModalProps {
  onClose: () => void;
  onSubmit: (name: string, folder: string) => void;
}

const DEFAULT_FOLDER = '~/Claude/';

export function NewTaskModal({ onClose, onSubmit }: NewTaskModalProps) {
  const [name, setName] = useState('');
  const [folder, setFolder] = useState(DEFAULT_FOLDER);

  const handleBrowse = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (selected && typeof selected === 'string') {
      setFolder(selected);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit(name.trim(), folder);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-[var(--bg-primary)] rounded-xl p-6 w-96 shadow-xl border border-[var(--border)]">
        <h2 className="text-base font-bold text-[var(--text-primary)] mb-4">New Task</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            autoFocus
            type="text"
            placeholder="What are you working on?"
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)] truncate flex-1">📁 {folder}</span>
            <button
              type="button"
              onClick={handleBrowse}
              className="text-xs text-amber-500 hover:underline shrink-0"
            >
              Change folder
            </button>
          </div>
          <div className="flex gap-2 justify-end mt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Start Task →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
