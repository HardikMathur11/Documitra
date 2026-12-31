import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  FileText,
  Globe,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { SafeMarkdown } from './lib/markdown';
import { LandingPage } from './components/LandingPage';
import { AuthView, type AuthUser } from './components/AuthView';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'documitra_token';

interface DocItem {
  _id: string;
  title: string;
  type: 'pdf' | 'url' | 'text';
  status: 'processing' | 'ready' | 'failed';
  error?: string;
  chunkCount: number;
  createdAt: string;
}

interface SourceItem {
  documentId: string;
  title: string;
  snippet: string;
  score?: number;
}

interface MsgItem {
  _id?: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: SourceItem[];
  answered?: boolean;
}

interface HealthInfo {
  ok: boolean;
  db: string;
  vectorStore: string;
  embeddingProvider: string;
  groqConfigured: boolean;
}

const STARTER_PROMPTS = [
  { title: 'Summarize Docs', text: 'Summarize the key points from my uploaded documents' },
  { title: 'What is uploaded?', text: 'What files have been uploaded so far?' },
  { title: 'Ask Anything', text: 'Explain how RAG improves AI chatbot accuracy' },
];

export default function App() {
  const [view, setView] = useState<'landing' | 'login' | 'signup' | 'chat'>('landing');
  const [token, setToken] = useState<string>(() => {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(token));

  const [dark, setDark] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [uploadTab, setUploadTab] = useState<'file' | 'url' | 'text'>('file');
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [messages, setMessages] = useState<MsgItem[]>([]);
  const [health, setHealth] = useState<HealthInfo | null>(null);

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [openSources, setOpenSources] = useState<Record<number, boolean>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  const [urlInput, setUrlInput] = useState('');
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  const authHeaders = (extra: Record<string, string> = {}) => ({
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  // Verify existing saved token on mount
  useEffect(() => {
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    fetch(`${API_BASE}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('invalid'))))
      .then((d: { user: AuthUser }) => {
        setUser(d.user);
        setView('chat');
      })
      .catch(() => {
        try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
        setToken('');
        setUser(null);
        setView('landing');
      })
      .finally(() => setCheckingAuth(false));
  }, [token]);

  const handleAuthSuccess = (newToken: string, newUser: AuthUser) => {
    try { localStorage.setItem(TOKEN_KEY, newToken); } catch { /* ignore */ }
    setToken(newToken);
    setUser(newUser);
    setView('chat');
    showToast(`Welcome, ${newUser.name}!`);
  };

  const handleLogout = () => {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
    setToken('');
    setUser(null);
    setDocs([]);
    setMessages([]);
    setView('landing');
  };

  const fetchDocs = async () => {
    if (!token) return;
    try {
      const r = await fetch(`${API_BASE}/api/documents`, { headers: authHeaders() });
      if (r.ok) setDocs(((await r.json()) as { documents: DocItem[] }).documents);
    } catch { /* ignore */ }
  };

  const fetchHealth = async () => {
    try {
      const r = await fetch(`${API_BASE}/api/health`);
      if (r.ok) setHealth((await r.json()) as HealthInfo);
      else setHealth(null);
    } catch { setHealth(null); }
  };

  const fetchMessages = async () => {
    if (!token) return;
    try {
      const r = await fetch(`${API_BASE}/api/messages`, { headers: authHeaders() });
      if (r.ok) setMessages(((await r.json()) as { messages: MsgItem[] }).messages);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (view !== 'chat' || !token) return;
    void fetchDocs();
    void fetchMessages();
    void fetchHealth();
    const id = setInterval(() => {
      void fetchDocs();
      void fetchHealth();
    }, 4000);
    return () => clearInterval(id);
  }, [view, token]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  if (checkingAuth) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-[#fdf4ff] via-[#f0f7ff] to-[#ecfeff]">
        <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
      </div>
    );
  }

  if (view === 'landing') {
    return <LandingPage onGetStarted={() => setView('signup')} onSignIn={() => setView('login')} />;
  }

  if (view === 'login' || view === 'signup') {
    return (
      <AuthView
        initialMode={view}
        onSuccess={handleAuthSuccess}
        onBack={() => setView('landing')}
      />
    );
  }

  const uploadFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`${API_BASE}/api/documents`, {
        method: 'POST',
        headers: authHeaders(),
        body: fd,
      });
      if (!r.ok) {
        const e = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(e.error || 'Upload failed');
      }
      showToast(`Uploaded "${file.name}" — indexing...`);
      await fetchDocs();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed', 'err');
    } finally { setUploading(false); }
  };

  const uploadUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setUploading(true);
    try {
      const r = await fetch(`${API_BASE}/api/documents`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ type: 'url', url: urlInput.trim() }),
      });
      if (!r.ok) {
        const err = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'URL ingestion failed');
      }
      setUrlInput('');
      showToast('Web page queued for indexing');
      await fetchDocs();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'URL ingestion failed', 'err');
    } finally { setUploading(false); }
  };

  const uploadText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textTitle.trim() || !textBody.trim()) return;
    setUploading(true);
    try {
      const r = await fetch(`${API_BASE}/api/documents`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ type: 'text', title: textTitle.trim(), text: textBody.trim() }),
      });
      if (!r.ok) {
        const err = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to add text');
      }
      setTextTitle('');
      setTextBody('');
      showToast('Text document indexed');
      await fetchDocs();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add text', 'err');
    } finally { setUploading(false); }
  };

  const deleteDoc = async (id: string) => {
    await fetch(`${API_BASE}/api/documents/${id}`, { method: 'DELETE', headers: authHeaders() });
    showToast('Document removed');
    await fetchDocs();
  };

  const clearChat = async () => {
    await fetch(`${API_BASE}/api/messages`, { method: 'DELETE', headers: authHeaders() });
    setMessages([]);
    showToast('Chat cleared');
  };

  const sendMessage = async (override?: string) => {
    const question = (override ?? input).trim();
    if (!question || streaming) return;

    setInput('');
    setStreaming(true);
    setMessages((prev) => [...prev, { role: 'user', text: question }, { role: 'assistant', text: '', sources: [] }]);

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ question }),
      });

      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', text: err.error || 'Request failed.' };
          return copy;
        });
        setStreaming(false);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const payload = JSON.parse(line.slice(5).trim());
            if (currentEvent === 'token') {
              setMessages((prev) => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                copy[copy.length - 1] = { ...last, text: last.text + payload.text };
                return copy;
              });
            } else if (currentEvent === 'sources') {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { ...copy[copy.length - 1], sources: payload.sources };
                return copy;
              });
            } else if (currentEvent === 'error') {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { role: 'assistant', text: payload.message || 'AI error' };
                return copy;
              });
            }
          }
        }
      }
    } catch {
      setMessages((prev) => {
        const copy = [...prev];
        copy[copy.length - 1] = { role: 'assistant', text: 'Network error. Is the backend running?' };
        return copy;
      });
    } finally { setStreaming(false); }
  };

  const readyCount = docs.filter((d) => d.status === 'ready').length;
  const totalChunks = docs.reduce((s, d) => s + (d.chunkCount || 0), 0);

  return (
    <div className="relative flex h-screen overflow-hidden bg-gradient-to-br from-[#fdf4ff] via-[#f0f7ff] to-[#ecfeff] text-slate-900 dark:from-[#090d16] dark:via-[#0b1120] dark:to-[#0f172a] dark:text-slate-100">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-orb absolute -top-28 left-1/4 h-[28rem] w-[28rem] rounded-full bg-fuchsia-300/30 blur-[110px] dark:bg-fuchsia-600/15" />
        <div className="animate-orb-delayed absolute -bottom-24 right-1/5 h-[26rem] w-[26rem] rounded-full bg-sky-300/35 blur-[110px] dark:bg-sky-600/15" />
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-2.5 text-sm font-medium shadow-2xl border backdrop-blur ${
            toast.type === 'err'
              ? 'bg-red-600/95 text-white border-red-500'
              : 'bg-slate-900/95 text-white border-slate-700 dark:bg-white/95 dark:text-slate-900'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-80 translate-x-0' : 'w-0 -translate-x-full overflow-hidden'
        } relative z-30 flex shrink-0 flex-col border-r border-white/80 bg-white/80 backdrop-blur-xl transition-all duration-200 dark:border-slate-800/80 dark:bg-slate-900/80`}
      >
        <div className="flex items-center justify-between border-b border-slate-200/70 px-4 py-4 dark:border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <div className="icon-3d flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-sky-500 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight leading-none">DocuMitra</h1>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Your AI Document Buddy</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Upload Tabs */}
        <div className="p-3.5 border-b border-slate-200/70 dark:border-slate-800/80 space-y-3">
          <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 text-xs font-medium dark:bg-slate-800/80">
            {(['file', 'url', 'text'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setUploadTab(t)}
                className={`rounded-lg py-1.5 capitalize transition ${
                  uploadTab === t
                    ? 'bg-white text-violet-700 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {uploadTab === 'file' && (
            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void uploadFile(e.dataTransfer.files?.[0]);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
                dragging
                  ? 'border-fuchsia-500 bg-fuchsia-500/10'
                  : 'border-violet-200 hover:border-fuchsia-400 hover:bg-violet-500/5 dark:border-slate-700'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
              ) : (
                <Upload className="h-6 w-6 text-violet-500" />
              )}
              <span className="mt-2 text-xs font-semibold">Drop PDF, TXT, or MD</span>
              <span className="mt-0.5 text-[11px] text-slate-500">Click or drag & drop (max 10 MB)</span>
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => void uploadFile(e.target.files?.[0])}
              />
            </label>
          )}

          {uploadTab === 'url' && (
            <form onSubmit={uploadUrl} className="space-y-2">
              <div className="relative">
                <Globe className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://example.com/article"
                  className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                disabled={uploading}
                className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
              >
                {uploading ? 'Indexing...' : 'Fetch & Index URL'}
              </button>
            </form>
          )}

          {uploadTab === 'text' && (
            <form onSubmit={uploadText} className="space-y-2">
              <input
                required
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
                placeholder="Document title"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              <textarea
                required
                rows={3}
                value={textBody}
                onChange={(e) => setTextBody(e.target.value)}
                placeholder="Paste your knowledge text..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={uploading}
                className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
              >
                {uploading ? 'Saving...' : 'Add to Knowledge Base'}
              </button>
            </form>
          )}
        </div>

        {/* Document List */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Knowledge ({docs.length})</span>
            <span className="text-emerald-600 dark:text-emerald-400">{totalChunks} chunks</span>
          </div>

          {docs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-violet-200 p-5 text-center text-xs text-slate-500 dark:border-slate-700">
              Upload your first document above to power cited answers.
            </div>
          ) : (
            docs.map((d) => (
              <div
                key={d._id}
                className="group flex items-start justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/80 p-2.5 text-xs transition hover:border-violet-400/60 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {d.type === 'url' ? (
                      <Globe className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-violet-500" />
                    )}
                    <p className="truncate font-medium">{d.title}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[10px]">
                    <span
                      className={`inline-flex items-center rounded-full px-1.5 py-0.5 font-medium ${
                        d.status === 'ready'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : d.status === 'failed'
                            ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {d.status === 'processing' && <Loader2 className="mr-1 h-2.5 w-2.5 animate-spin" />}
                      {d.status}
                    </span>
                    <span className="text-slate-400">{d.chunkCount} chunks</span>
                  </div>
                  {d.error && <p className="mt-1 text-[10px] text-red-500 line-clamp-2">{d.error}</p>}
                </div>
                <button
                  onClick={() => void deleteDoc(d._id)}
                  className="rounded-lg p-1 text-slate-400 opacity-70 hover:bg-red-500/10 hover:text-red-500"
                  title="Delete document"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* User + Health Footer */}
        <div className="border-t border-slate-200/70 p-3.5 text-[11px] space-y-2 dark:border-slate-800/80">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5" />
              {health?.vectorStore === 'qdrant' ? 'Qdrant Vector' : 'Cosine Vector'}
            </span>
            <span className={`inline-flex items-center gap-1 font-medium ${health?.ok ? 'text-emerald-600' : 'text-red-500'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${health?.ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {health?.ok ? 'Online' : 'Offline'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5" />
              Groq AI
            </span>
            <span className={health?.groqConfigured ? 'text-emerald-600 font-medium' : 'text-amber-500 font-medium'}>
              {health?.groqConfigured ? 'Ready' : 'No key'}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-100/80 px-2.5 py-2 dark:bg-slate-800/60">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{user?.name}</p>
              <p className="truncate text-[10px] text-slate-500">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950/50"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Chat Panel */}
      <div className="relative z-10 flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-white/80 bg-white/70 px-4 py-3 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen((o) => !o)}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm font-bold">
              <span>DocuMitra</span>
              {readyCount > 0 && (
                <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                  {readyCount} doc{readyCount === 1 ? '' : 's'} ready
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 0 && (
              <button
                onClick={() => void clearChat()}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear chat
              </button>
            )}
            <button
              onClick={() => setDark((d) => !d)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.length === 0 ? (
              <div className="animate-fade-up flex flex-col items-center justify-center py-12 text-center">
                <div className="animate-float-3d icon-3d flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-sky-500 text-white">
                  <Bot className="h-10 w-10" />
                </div>
                <h2 className="mt-7 text-3xl sm:text-4xl font-extrabold tracking-tight bg-gradient-to-r from-violet-700 via-fuchsia-600 to-sky-600 bg-clip-text text-transparent">
                  Namaste, {user?.name?.split(' ')[0] || 'friend'}!
                </h2>
                <p className="mt-3 max-w-md text-sm text-slate-600 dark:text-slate-400">
                  Upload PDFs, URLs, or notes in the sidebar. Ask anything about your documents or
                  any general topic — your chat history is saved automatically.
                </p>
                <div className="mt-9 grid w-full max-w-2xl gap-4 sm:grid-cols-3">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p.title}
                      onClick={() => void sendMessage(p.text)}
                      className="card-3d rounded-2xl border border-white/90 bg-white/85 p-4 text-left shadow-md shadow-violet-200/40 backdrop-blur-md hover:border-violet-400 dark:border-slate-800 dark:bg-slate-900/75 dark:shadow-none"
                    >
                      <p className="text-xs font-bold text-violet-600 dark:text-violet-400">{p.title}</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{p.text}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div key={idx} className={`animate-fade-up flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <div className="icon-3d flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div className="max-w-[82%] space-y-1.5">
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'rounded-tr-sm bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500 text-white shadow-lg shadow-fuchsia-500/20'
                          : 'rounded-tl-sm border border-white/90 bg-white/90 shadow-md shadow-slate-200/50 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85 dark:shadow-none'
                      }`}
                    >
                      {m.role === 'assistant' ? (
                        m.text ? (
                          <SafeMarkdown text={m.text} />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 py-0.5">
                            <span className="typing-dot h-2 w-2 rounded-full bg-violet-500" style={{ animationDelay: '0ms' }} />
                            <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-500" style={{ animationDelay: '150ms' }} />
                            <span className="typing-dot h-2 w-2 rounded-full bg-sky-500" style={{ animationDelay: '300ms' }} />
                          </span>
                        )
                      ) : (
                        m.text
                      )}
                    </div>

                    {m.role === 'assistant' && m.text && (
                      <div className="flex items-center gap-3 px-1 text-[11px] text-slate-400">
                        <button
                          onClick={() => {
                            void navigator.clipboard.writeText(m.text);
                            setCopiedIdx(idx);
                            setTimeout(() => setCopiedIdx(null), 1500);
                          }}
                          className="flex items-center gap-1 hover:text-slate-600 dark:hover:text-slate-200"
                        >
                          {copiedIdx === idx ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                          {copiedIdx === idx ? 'Copied' : 'Copy'}
                        </button>

                        {m.sources && m.sources.length > 0 && (
                          <button
                            onClick={() => setOpenSources((s) => ({ ...s, [idx]: !s[idx] }))}
                            className="flex items-center gap-1 font-medium text-violet-600 hover:underline dark:text-violet-400"
                          >
                            {openSources[idx] ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            {m.sources.length} source{m.sources.length === 1 ? '' : 's'}
                          </button>
                        )}
                      </div>
                    )}

                    {m.role === 'assistant' && openSources[idx] && m.sources && m.sources.length > 0 && (
                      <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white/90 p-3 text-xs backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
                        {m.sources.map((src, sIdx) => (
                          <div key={sIdx} className="space-y-0.5">
                            <div className="flex items-center justify-between font-semibold">
                              <span>
                                [{sIdx + 1}] {src.title}
                              </span>
                              {src.score !== undefined && (
                                <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-mono text-violet-600 dark:text-violet-300">
                                  {src.score}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-500 dark:text-slate-400 line-clamp-3">{src.snippet}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={endRef} />
          </div>
        </main>

        <footer className="border-t border-white/80 bg-white/70 p-3 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/50">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-violet-200/90 bg-white px-3.5 py-2 shadow-sm focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 dark:border-slate-700 dark:bg-slate-950"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={readyCount > 0 ? 'Ask about your documents or anything else...' : 'Ask anything, or upload a document...'}
              className="flex-1 bg-transparent px-1 text-sm focus:outline-none"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500 text-white shadow-sm transition hover:opacity-95 disabled:opacity-40"
              aria-label="Send"
            >
              {streaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
          <p className="mt-1.5 text-center text-[10px] text-slate-400">
            DocuMitra • Chats & documents saved privately to your account
          </p>
        </footer>
      </div>
    </div>
  );
}
