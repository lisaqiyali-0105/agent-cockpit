import { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { TerminalChunk } from '../types';
import '@xterm/xterm/css/xterm.css';

interface TerminalPaneProps {
  taskId: string;
  isDark: boolean;
}

export function TerminalPane({ taskId, isDark }: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [reply, setReply] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      theme: isDark
        ? { background: '#0f172a', foreground: '#f1f5f9' }
        : { background: '#f8fafc', foreground: '#0f172a' },
      fontSize: 13,
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      cursorBlink: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(containerRef.current);
    fitAddon.fit();

    terminalRef.current = term;
    fitAddonRef.current = fitAddon;

    const unlistenPromise = listen<TerminalChunk>('terminal-output', event => {
      if (event.payload.taskId === taskId) {
        term.write(event.payload.data);
      }
    });

    const observer = new ResizeObserver(() => {
      fitAddonRef.current?.fit();
    });
    observer.observe(containerRef.current);

    return () => {
      unlistenPromise.then(f => f());
      observer.disconnect();
      term.dispose();
    };
  }, [taskId, isDark]);

  const handleSendReply = async () => {
    if (!reply.trim()) return;
    await invoke('send_input', { taskId, input: reply + '\n' });
    setReply('');
  };

  return (
    <div className="flex flex-col h-full border-t border-[var(--border)]">
      <div ref={containerRef} className="flex-1 p-2 overflow-hidden" />
      <div className="flex items-center gap-2 p-3 border-t border-[var(--border)] bg-[var(--bg-primary)]">
        <input
          type="text"
          value={reply}
          onChange={e => setReply(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSendReply()}
          placeholder="Reply to Claude..."
          className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[var(--border)] bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
        <button
          onClick={handleSendReply}
          className="px-4 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold rounded-lg transition-colors"
        >
          Send
        </button>
      </div>
    </div>
  );
}
