import { useMemo, useState } from 'react';
import { Check, Copy, Download, Eye, EyeOff } from 'lucide-react';

interface Block {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

function parseCodeFences(raw: string): Block[] {
  const blocks: Block[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(raw);

  while (match !== null) {
    if (match.index > lastIndex) {
      blocks.push({ type: 'text', content: raw.slice(lastIndex, match.index) });
    }
    blocks.push({
      type: 'code',
      language: (match[1] || 'text').toLowerCase(),
      content: match[2].replace(/\n$/, ''),
    });
    lastIndex = match.index + match[0].length;
    match = regex.exec(raw);
  }

  if (lastIndex < raw.length) {
    const tail = raw.slice(lastIndex);
    // Support in-progress streamed fence cleanly
    const openMatch = tail.match(/```([a-zA-Z0-9_-]*)\n?([\s\S]*)$/);
    if (openMatch && openMatch.index !== undefined) {
      if (openMatch.index > 0) {
        blocks.push({ type: 'text', content: tail.slice(0, openMatch.index) });
      }
      blocks.push({
        type: 'code',
        language: (openMatch[1] || 'text').toLowerCase(),
        content: openMatch[2],
      });
    } else {
      blocks.push({ type: 'text', content: tail });
    }
  }
  return blocks;
}

function renderInline(line: string, keyPrefix: string) {
  const parts: Array<string | { kind: 'code' | 'bold' | 'italic'; text: string }> = [];
  const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
  let last = 0;
  let m: RegExpExecArray | null = tokenRe.exec(line);
  while (m !== null) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('`')) {
      parts.push({ kind: 'code', text: tok.slice(1, -1) });
    } else if (tok.startsWith('**')) {
      parts.push({ kind: 'bold', text: tok.slice(2, -2) });
    } else if (tok.startsWith('*')) {
      parts.push({ kind: 'italic', text: tok.slice(1, -1) });
    }
    last = m.index + tok.length;
    m = tokenRe.exec(line);
  }
  if (last < line.length) parts.push(line.slice(last));

  return parts.map((p, idx) => {
    if (typeof p === 'string') return <span key={`${keyPrefix}-${idx}`}>{p}</span>;
    if (p.kind === 'code') {
      return (
        <code
          key={`${keyPrefix}-${idx}`}
          className="px-1.5 py-0.5 text-[12px] font-mono bg-slate-100 text-slate-900 rounded"
        >
          {p.text}
        </code>
      );
    }
    if (p.kind === 'italic') {
      return (
        <em key={`${keyPrefix}-${idx}`} className="italic text-slate-700">
          {p.text}
        </em>
      );
    }
    return (
      <strong key={`${keyPrefix}-${idx}`} className="font-semibold text-slate-900">
        {p.text}
      </strong>
    );
  });
}

function TextBlock({ content }: { content: string }) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const flushList = (key: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      elements.push(
        <ol key={key} className="list-decimal pl-5 space-y-1 my-2 text-sm text-slate-800">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-li-${i}`)}</li>
          ))}
        </ol>,
      );
    } else {
      elements.push(
        <ul key={key} className="list-disc pl-5 space-y-1 my-2 text-sm text-slate-800">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item, `${key}-li-${i}`)}</li>
          ))}
        </ul>,
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();
    const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);

    if (ulMatch) {
      if (listItems.length > 0 && listOrdered) flushList(`ol-${idx}`);
      listOrdered = false;
      listItems.push(ulMatch[1]);
      return;
    }
    if (olMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(`ul-${idx}`);
      listOrdered = true;
      listItems.push(olMatch[1]);
      return;
    }

    flushList(`list-${idx}`);
    if (!trimmed) return;

    if (/^-{3,}$/.test(trimmed)) {
      elements.push(<hr key={`hr-${idx}`} className="my-3 border-slate-200" />);
    } else if (trimmed.startsWith('> ')) {
      elements.push(
        <div key={`bq-${idx}`} className="my-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-700">
          {renderInline(trimmed.slice(2), `bq-${idx}`)}
        </div>,
      );
    } else if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={`h4-${idx}`} className="text-sm font-semibold text-slate-900 mt-3 mb-1">
          {renderInline(trimmed.slice(4), `h4-${idx}`)}
        </h4>,
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${idx}`} className="text-[15px] font-semibold text-slate-900 mt-3.5 mb-1">
          {renderInline(trimmed.slice(3), `h3-${idx}`)}
        </h3>,
      );
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h2 key={`h2-${idx}`} className="text-base font-semibold text-slate-900 mt-3.5 mb-1.5">
          {renderInline(trimmed.slice(2), `h2-${idx}`)}
        </h2>,
      );
    } else {
      elements.push(
        <p key={`p-${idx}`} className="text-sm leading-relaxed text-slate-800 my-1.5">
          {renderInline(trimmed, `p-${idx}`)}
        </p>,
      );
    }
  });

  flushList('list-end');
  return <div>{elements}</div>;
}

function detectFilePath(content: string, language: string): string {
  const firstLine = content.split('\n')[0]?.trim() || '';
  const match = firstLine.match(/^(?:\/\/|#|<!--)\s*([a-zA-Z0-9._/\-]+\.[a-zA-Z0-9]+)(?:\s*-->)?$/);
  if (match) {
    return match[1].replace(/^\/+/, '');
  }
  const extMap: Record<string, string> = {
    html: 'html',
    svg: 'svg',
    kotlin: 'kt',
    kt: 'kt',
    xml: 'xml',
    gradle: 'gradle.kts',
    kts: 'gradle.kts',
    typescript: 'ts',
    ts: 'ts',
    tsx: 'tsx',
    javascript: 'js',
    js: 'js',
    python: 'py',
    py: 'py',
    json: 'json',
    css: 'css',
  };
  const ext = extMap[language] || 'txt';
  return `builds/fold-build.${ext}`;
}

function CodeBlock({
  language,
  content,
  onSaveToPreview,
  onAddToRepo,
  isStreaming,
}: {
  language: string;
  content: string;
  onSaveToPreview?: (code: string, lang: string) => void;
  onAddToRepo?: (filePath: string, content: string, language: string) => void;
  isStreaming?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [addedToRepo, setAddedToRepo] = useState(false);
  const [showInlinePreview, setShowInlinePreview] = useState(false);
  const isPreviewable = language === 'html' || language === 'svg';
  const detectedPath = useMemo(() => detectFilePath(content, language), [content, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownload = () => {
    const filename = detectedPath.split('/').pop() || 'fold-build.txt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleAdd = () => {
    if (!onAddToRepo) return;
    onAddToRepo(detectedPath, content, language || 'text');
    setAddedToRepo(true);
    window.setTimeout(() => setAddedToRepo(false), 1800);
  };

  const srcDoc =
    language === 'svg'
      ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">${content}</body></html>`
      : content;

  return (
    <div className="my-2.5 border border-slate-200 rounded-lg overflow-hidden bg-white">
      <div className="px-3 py-1.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono text-slate-600 flex-1 min-w-0 truncate" title={detectedPath}>
          {detectedPath.startsWith('builds/') ? language || 'code' : detectedPath}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {isPreviewable && (
            <button
              type="button"
              onClick={() => {
                if (onSaveToPreview) {
                  onSaveToPreview(content, language);
                } else {
                  setShowInlinePreview((v) => !v);
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 cursor-pointer whitespace-nowrap"
            >
              {showInlinePreview ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {onSaveToPreview ? 'Preview' : showInlinePreview ? 'Hide' : 'Preview'}
            </button>
          )}
          {onAddToRepo && (
            <button
              type="button"
              disabled={isStreaming}
              onClick={handleAdd}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {addedToRepo ? <Check className="w-3 h-3 text-emerald-700" /> : null}
              {addedToRepo ? 'Added' : 'Add to Repo'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            Save
          </button>
        </div>
      </div>

      {showInlinePreview && isPreviewable ? (
        <iframe
          title="Live build preview"
          srcDoc={srcDoc}
          sandbox="allow-scripts"
          className="w-full h-80 bg-white border-0"
        />
      ) : (
        <pre className="p-3 text-[12px] font-mono text-slate-800 overflow-x-auto leading-relaxed max-h-[360px]">
          <code>{content}</code>
        </pre>
      )}
    </div>
  );
}

export function RichMessage({
  content,
  onOpenPreview,
  onAddToRepo,
  isStreaming,
}: {
  content: string;
  onOpenPreview?: (code: string, lang: string) => void;
  onAddToRepo?: (filePath: string, content: string, language: string) => void;
  isStreaming?: boolean;
}) {
  const blocks = useMemo(() => parseCodeFences(content), [content]);
  return (
    <div className="space-y-1">
      {blocks.map((block, idx) =>
        block.type === 'code' ? (
          <CodeBlock
            key={idx}
            language={block.language || 'text'}
            content={block.content}
            onSaveToPreview={onOpenPreview}
            onAddToRepo={onAddToRepo}
            isStreaming={isStreaming}
          />
        ) : (
          <TextBlock key={idx} content={block.content} />
        ),
      )}
    </div>
  );
}
