import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Trash2 } from 'lucide-react';
import { aiService } from '../../services/aiService';
import { extractErrorMessage, formatTime12h } from '../../utils/formatters';
import Alert from '../../components/Alert';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Card from '../../components/Card';
import PageHeader from '../../components/PageHeader';

const QUICK_PROMPTS = [
  'What is my leave balance?',
  'Did I check in today?',
  'Is my latest payslip available?',
  'What tasks are assigned to me?',
];

export default function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await aiService.getHistory();
      setMessages(res.messages || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load conversation history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (text) => {
    const trimmed = String(text || '').trim();
    if (trimmed.length < 2 || sending) return;

    setError('');
    setInput('');
    const optimisticUser = { role: 'user', content: trimmed, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);

    try {
      const res = await aiService.chat(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          sources: res.sources || [],
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(extractErrorMessage(err, 'AI assistant could not respond right now.'));
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await aiService.clearHistory();
      setMessages([]);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not clear history.'));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI HR Assistant"
        subtitle="Ask about your own leave balances, attendance, tasks or payslip status."
        action={
          messages.length > 0 && (
            <Button variant="secondary" size="sm" icon={Trash2} onClick={handleClear}>
              Clear history
            </Button>
          )
        }
      />

      {error && <Alert onRetry={loadHistory}>{error}</Alert>}

      <Card padding="p-0" className="flex h-[540px] flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            <span>Scoped strictly to your signed-in HR records</span>
          </div>
          <Badge tone="info" showDot={false}>
            Authorized access only
          </Badge>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="space-y-3">
              <div className="h-10 w-2/3 rounded bg-slate-100" />
              <div className="ml-auto h-10 w-1/2 rounded bg-slate-100" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Sparkles className="mb-2 h-6 w-6 text-blue-600" />
              <p className="text-sm font-medium text-slate-900">Ask a question to get started</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Try one of the prompts below. Responses use only your own leave, attendance, task and payslip records.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-xl rounded-md px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <p>{m.content}</p>
                  {m.role === 'assistant' && m.sources?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-200/80 pt-1.5">
                      {m.sources.map((src) => (
                        <span
                          key={src}
                          className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500"
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="mt-1 text-[11px] text-slate-400">
                  {formatTime12h(m.createdAt)}
                </span>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {messages.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-slate-50/60 px-4 py-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your leave balance, attendance, tasks or payslip..."
            aria-label="Ask AI HR Assistant"
            className="min-h-[40px] flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
          <Button type="submit" icon={Send} loading={sending} disabled={input.trim().length < 2}>
            {sending ? 'Thinking...' : 'Send'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
