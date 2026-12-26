import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Send, Sparkles, X } from 'lucide-react';
import { aiService } from '../services/aiService';
import { extractErrorMessage } from '../utils/formatters';
import Button from './Button';

export default function AiChatDrawer() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (pathname === '/assistant') {
      setOpen(false);
    }
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    aiService
      .getHistory()
      .then((res) => setMessages((res.messages || []).slice(-10)))
      .catch(() => {});

    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname === '/assistant') {
    return null;
  }

  const handleSend = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (q.length < 2 || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: q }]);
    setSending(true);
    try {
      const res = await aiService.chat(q);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: extractErrorMessage(err, 'Unable to respond.') },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open AI HR Assistant"
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
      >
        <Sparkles className="h-3.5 w-3.5 text-blue-600" />
        <span className="hidden sm:inline">Ask AI</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30">
          <div className="flex h-full w-full max-w-sm flex-col border-l border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-semibold text-slate-900">HR Assistant</span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/assistant"
                  onClick={() => setOpen(false)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  Full view
                </Link>
                <button
                  type="button"
                  aria-label="Close assistant"
                  onClick={() => setOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              {messages.length === 0 ? (
                <p className="py-8 text-center text-slate-500">
                  Ask about your own leave balance, attendance today, tasks or payslip status.
                </p>
              ) : (
                messages.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-md px-3 py-2 leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-8 bg-blue-600 text-white'
                        : 'mr-6 border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {m.content}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 p-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question..."
                className="min-h-[38px] flex-1 rounded-md border border-slate-300 px-3 text-xs focus:border-blue-600 focus:outline-none"
              />
              <Button type="submit" size="sm" icon={Send} loading={sending}>
                Send
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
