import { ArrowRight, BookOpen, Lock, Sparkles, UploadCloud, Zap, MessageSquareHeart } from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
}

export function LandingPage({ onGetStarted, onSignIn }: LandingPageProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#fdf4ff] via-[#f0f7ff] to-[#ecfeff] text-slate-900">
      {/* Colorful animated 3D background orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="animate-orb absolute -top-24 -left-16 h-[28rem] w-[28rem] rounded-full bg-fuchsia-300/35 blur-[110px]" />
        <div className="animate-orb-delayed absolute top-24 right-0 h-[30rem] w-[30rem] rounded-full bg-sky-300/40 blur-[120px]" />
        <div className="animate-orb absolute -bottom-24 left-1/3 h-[26rem] w-[26rem] rounded-full bg-amber-200/45 blur-[110px]" />
      </div>

      {/* Navbar */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="icon-3d flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-sky-500 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-violet-700 via-fuchsia-600 to-sky-600 bg-clip-text text-transparent">
            DocuMitra
          </span>
        </div>

        <nav className="flex items-center gap-3">
          <button
            onClick={onSignIn}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-white/70 hover:text-violet-700"
          >
            Sign in
          </button>
          <button
            onClick={onGetStarted}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/25 transition hover:-translate-y-0.5 hover:shadow-xl"
          >
            Get started <ArrowRight className="h-4 w-4" />
          </button>
        </nav>
      </header>

      {/* Hero */}
      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-10">
        <section className="grid items-center gap-12 lg:grid-cols-2">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3.5 py-1.5 text-xs font-bold text-violet-700 shadow-sm ring-1 ring-violet-200/80 backdrop-blur">
              <Zap className="h-3.5 w-3.5 text-amber-500" /> Smart Document Q&amp;A • Private &amp; Cited
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Turn your documents into{' '}
              <span className="bg-gradient-to-r from-violet-600 via-fuchsia-500 to-sky-500 bg-clip-text text-transparent">
                instant answers
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Upload resumes, research PDFs, notes, or web pages—DocuMitra reads them in seconds,
              answers your questions with exact source citations, and keeps every conversation
              privately saved to your account.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                onClick={onGetStarted}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-500 to-pink-500 px-7 py-3.5 text-sm font-bold text-white shadow-xl shadow-fuchsia-500/30 transition hover:-translate-y-0.5 hover:shadow-2xl"
              >
                Try DocuMitra Free <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={onSignIn}
                className="rounded-2xl border border-white/90 bg-white/80 px-7 py-3.5 text-sm font-bold text-slate-700 shadow-md backdrop-blur transition hover:-translate-y-0.5 hover:bg-white"
              >
                Sign In to Your Chats
              </button>
            </div>
            <p className="mt-4 text-xs font-medium text-slate-500">
              No credit card required • PDF, TXT, MD &amp; URL support • Persistent chat history
            </p>
          </div>

          {/* 3D Floating Visual Card */}
          <div className="animate-float-3d mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-white/90 bg-white/80 p-7 shadow-2xl shadow-violet-500/15 backdrop-blur-xl">
              <div className="flex flex-col items-center gap-5">
                <div className="grid w-full grid-cols-4 gap-2.5">
                  {[
                    { icon: UploadCloud, label: 'PDF', bg: 'from-violet-500 to-purple-600' },
                    { icon: BookOpen, label: 'Docs', bg: 'from-fuchsia-500 to-pink-500' },
                    { icon: Zap, label: 'URLs', bg: 'from-sky-500 to-cyan-500' },
                    { icon: MessageSquareHeart, label: 'Notes', bg: 'from-amber-500 to-orange-500' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50/90 py-3.5 shadow-sm ring-1 ring-slate-100"
                    >
                      <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${item.bg} text-white shadow-md`}>
                        <item.icon className="h-4 w-4" />
                      </div>
                      <span className="text-[11px] font-bold text-slate-700">{item.label}</span>
                    </div>
                  ))}
                </div>

                <div className="h-6 w-0.5 rounded-full bg-gradient-to-b from-violet-400 to-fuchsia-400" />

                <div className="icon-3d flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-sky-500 text-white">
                  <Sparkles className="h-9 w-9" />
                </div>

                <div className="h-6 w-0.5 rounded-full bg-gradient-to-b from-fuchsia-400 to-sky-400" />

                <div className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-violet-50 via-fuchsia-50 to-sky-50 py-3.5 ring-1 ring-violet-100">
                  <Lock className="h-4 w-4 text-violet-600" />
                  <span className="text-xs font-bold text-slate-700">Private • Cited • Saved</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Colorful Feature Cards */}
        <section className="mt-24">
          <h2 className="text-center text-2xl font-extrabold sm:text-3xl">
            Everything you need in one{' '}
            <span className="bg-gradient-to-r from-fuchsia-600 to-sky-600 bg-clip-text text-transparent">
              smart workspace
            </span>
          </h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: UploadCloud,
                color: 'from-violet-500 to-purple-600',
                title: 'Upload Anything',
                desc: 'Drop PDFs, TXT, Markdown files, paste raw notes, or index web page URLs in seconds.',
              },
              {
                icon: BookOpen,
                color: 'from-fuchsia-500 to-pink-500',
                title: 'Smart RAG Citations',
                desc: 'DocuMitra retrieves relevant document chunks and attaches inline [1] source badges.',
              },
              {
                icon: MessageSquareHeart,
                color: 'from-sky-500 to-cyan-500',
                title: 'General AI Too',
                desc: 'Ask questions outside your docs too — Groq streams fast, helpful answers anytime.',
              },
              {
                icon: Lock,
                color: 'from-amber-500 to-orange-500',
                title: 'Private & Persistent',
                desc: 'Your account keeps every document and conversation safely saved across sessions.',
              },
            ].map((f) => (
              <div
                key={f.title}
                className="card-3d rounded-2xl border border-white/90 bg-white/80 p-5 shadow-md shadow-slate-200/50 backdrop-blur-md"
              >
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${f.color} text-white shadow-md`}>
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mt-20 rounded-3xl border border-white/90 bg-white/75 p-8 shadow-lg backdrop-blur-xl sm:p-10">
          <h2 className="text-center text-2xl font-extrabold">How DocuMitra works</h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { step: '01', color: 'text-violet-600 bg-violet-100', title: 'Create your account', desc: 'Sign up in seconds so all your files and chats stay saved privately.' },
              { step: '02', color: 'text-fuchsia-600 bg-fuchsia-100', title: 'Add your knowledge', desc: 'Upload PDFs, TXT, MD, paste text, or fetch any public web page.' },
              { step: '03', color: 'text-sky-600 bg-sky-100', title: 'Ask & get cited answers', desc: 'Chat naturally with streaming AI answers grounded in your documents.' },
            ].map((item) => (
              <div key={item.step} className="space-y-2.5">
                <span className={`inline-flex rounded-xl px-3 py-1 text-xs font-extrabold ${item.color}`}>
                  STEP {item.step}
                </span>
                <h3 className="text-base font-bold">{item.title}</h3>
                <p className="text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
