import React from 'react';

function renderInline(line: string) {
  const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[\d+\]|【\d+】)/g);
  return tokens.map((tok, tIdx) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={tIdx} className="font-semibold">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={tIdx} className="italic opacity-90">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code key={tIdx} className="rounded bg-black/10 dark:bg-white/10 px-1.5 py-0.5 text-xs font-mono">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (/^(\[\d+\]|【\d+】)$/.test(tok)) {
      const num = tok.replace(/\D/g, '');
      return (
        <span
          key={tIdx}
          className="mx-0.5 inline-flex items-center rounded-md bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-300 ring-1 ring-inset ring-blue-500/30"
        >
          [{num}]
        </span>
      );
    }
    return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
  });
}

export function SafeMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, pIdx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={pIdx} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
          return (
            <div key={pIdx} className="flex gap-2 pl-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500/80" />
              <span className="flex-1">{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={pIdx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}
