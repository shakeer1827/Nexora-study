import React, { useState } from 'react';
import { Check, Code2, Copy } from 'lucide-react';

function formatLanguageLabel(lang: string): string {
  const clean = lang.trim().toLowerCase();
  if (!clean || clean === 'text' || clean === 'plaintext' || clean === 'txt') return 'Plain text';
  if (clean === 'output') return 'Output';
  if (clean === 'py' || clean === 'python') return 'Python';
  if (clean === 'js' || clean === 'javascript') return 'JavaScript';
  if (clean === 'ts' || clean === 'typescript') return 'TypeScript';
  if (clean === 'cpp' || clean === 'c++') return 'C++';
  if (clean === 'sql') return 'SQL';
  if (clean === 'html') return 'HTML';
  if (clean === 'css') return 'CSS';
  if (clean === 'json') return 'JSON';
  if (clean === 'bash' || clean === 'sh' || clean === 'shell') return 'Terminal';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function CodeBlockCard({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const cleanLang = lang.trim().toLowerCase();
  const isOutputBlock = cleanLang === 'output' || cleanLang === 'text' || cleanLang === 'plaintext' || cleanLang === 'txt';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  return (
    <div
      className={`my-3 overflow-hidden rounded-xl border ${
        isOutputBlock
          ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-gradient-to-b from-slate-50 to-emerald-50/35 dark:from-slate-900 dark:to-emerald-950/20'
          : 'border-indigo-200/80 dark:border-indigo-900/60 bg-gradient-to-b from-slate-50 to-indigo-50/35 dark:from-slate-900 dark:to-indigo-950/25'
      }`}
    >
      <div
        className={`flex items-center justify-between border-b px-3.5 py-1.5 text-[11px] font-semibold ${
          isOutputBlock
            ? 'border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/75 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
            : 'border-indigo-200/70 dark:border-indigo-900/50 bg-indigo-50/75 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Code2
            className={`h-3.5 w-3.5 ${
              isOutputBlock ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'
            }`}
          />
          {formatLanguageLabel(lang)}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-white/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed font-mono text-slate-800 dark:text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    keyIdx += 1;

    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`c-${keyIdx}`}
          className="rounded-md border border-indigo-200/60 dark:border-indigo-800/60 bg-indigo-50/90 dark:bg-indigo-950/60 px-1.5 py-0.5 font-mono text-[0.86em] text-indigo-900 dark:text-indigo-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`b-${keyIdx}`} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      tokens.push(
        <em key={`i-${keyIdx}`} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        tokens.push(
          <a
            key={`a-${keyIdx}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:text-indigo-700"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        tokens.push(token);
      }
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  return stripped.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = parseTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

export function MarkdownContent({
  content,
  className = '',
}: {
  content: string;
  className?: string;
}) {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    blockKey += 1;

    // Fenced code blocks ```lang ... ```
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      blocks.push(<CodeBlockCard key={`code-${blockKey}`} lang={lang} code={codeLines.join('\n')} />);
      continue;
    }

    // Horizontal rules
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${blockKey}`} className="my-3 border-slate-200 dark:border-slate-700" />);
      i += 1;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const headingClass =
        level === 1
          ? 'font-display text-base sm:text-lg font-bold text-indigo-950 dark:text-white mt-2 mb-1.5'
          : level === 2
            ? 'font-display text-[15px] sm:text-base font-bold text-indigo-900 dark:text-indigo-200 mt-3.5 mb-1.5 border-l-3 border-indigo-500 pl-2.5'
            : 'font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white mt-3 mb-1 border-l-2 border-violet-400/80 pl-2.5';
      blocks.push(
        <div key={`h-${blockKey}`} className={headingClass}>
          {renderInline(text)}
        </div>
      );
      i += 1;
      continue;
    }

    // Markdown Tables
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !lines[i].trim().startsWith('```')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={`tbl-${blockKey}`}
          className="my-3 overflow-x-auto rounded-xl border border-indigo-200/75 dark:border-indigo-900/60 bg-white dark:bg-slate-900/70"
        >
          <table className="w-full text-left text-xs sm:text-[13px] border-collapse">
            <thead>
              <tr className="border-b border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/75 dark:bg-indigo-950/50">
                {headers.map((h, hIdx) => (
                  <th
                    key={`th-${hIdx}`}
                    className="px-3 py-2 font-semibold text-indigo-950 dark:text-indigo-200 whitespace-nowrap"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((row, rIdx) => (
                <tr key={`tr-${rIdx}`} className="even:bg-slate-50/55 dark:even:bg-slate-800/25 hover:bg-indigo-50/35 dark:hover:bg-indigo-950/25 transition-colors">
                  {headers.map((_, cIdx) => (
                    <td key={`td-${cIdx}`} className="px-3 py-2 text-slate-700 dark:text-slate-200 align-top">
                      {renderInline(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquotes
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${blockKey}`}
          className="my-2.5 border-l-3 border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30 rounded-r-lg px-3.5 py-2 text-slate-700 dark:text-slate-200"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Unordered Lists (- item or * item)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${blockKey}`} className="my-2 list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-200">
          {items.map((item, idx) => (
            <li key={`uli-${idx}`} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered Lists (1. item) — note: single line "1. What is X?" styled cleanly if isolated, list if multiple items
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ num: string; text: string }> = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const m = lines[i].trim().match(/^(\d+)\.\s+(.+)$/);
        if (m) items.push({ num: m[1], text: m[2] });
        i += 1;
      }

      if (items.length === 1 && items[0].text.length < 90 && !items[0].text.includes('`')) {
        blocks.push(
          <div
            key={`oh-${blockKey}`}
            className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white mt-3.5 mb-1"
          >
            {items[0].num}. {renderInline(items[0].text)}
          </div>
        );
      } else {
        blocks.push(
          <ol key={`ol-${blockKey}`} className="my-2 list-decimal pl-5 space-y-1 text-slate-700 dark:text-slate-200">
            {items.map((item, idx) => (
              <li key={`oli-${idx}`} className="leading-relaxed">
                {renderInline(item.text)}
              </li>
            ))}
          </ol>
        );
      }
      continue;
    }

    // Standard Paragraph (group consecutive plain lines until blank or special block)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^#{1,4}\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }

    const paraText = paraLines.join(' ');
    const isRememberNote = /^\*\*?(Remember|Tip|Important|Key Note|Example Output)\b/i.test(paraText);

    if (isRememberNote) {
      blocks.push(
        <div
          key={`note-${blockKey}`}
          className="my-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30 px-3.5 py-2 text-[13px] leading-relaxed text-slate-800 dark:text-slate-200"
        >
          {renderInline(paraText)}
        </div>
      );
    } else {
      blocks.push(
        <p key={`p-${blockKey}`} className="my-1.5 leading-relaxed text-slate-700 dark:text-slate-200">
          {renderInline(paraText)}
        </p>
      );
    }
  }

  return <div className={`space-y-0.5 text-sm ${className}`}>{blocks}</div>;
}
