import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface RichMarkdownViewProps {
  content: string;
}

function renderInlineFormatting(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={idx} className="italic text-slate-800 dark:text-slate-200">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-[#0062A8] dark:text-[#38BDF8]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-[#0077CC] dark:text-[#38BDF8] underline underline-offset-2 hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={idx}>{tok}</React.Fragment>;
  });
}

const CodeBlock: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard fallback ignored
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="my-2 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px]">
        <span className="font-mono font-medium text-slate-300">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function parseTableBlock(lines: string[], startIndex: number) {
  const rows: string[][] = [];
  let idx = startIndex;
  while (idx < lines.length && lines[idx].trim().startsWith('|')) {
    const raw = lines[idx].trim();
    const cells = raw
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
    const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c));
    if (!isSeparator) {
      rows.push(cells);
    }
    idx += 1;
  }
  return { rows, nextIndex: idx };
}

export const RichMarkdownView: React.FC<RichMarkdownViewProps> = ({ content }) => {
  const blocks: React.ReactNode[] = [];
  const segments = content.split(/```/);

  segments.forEach((segment, segIdx) => {
    if (segIdx % 2 === 1) {
      const firstNewline = segment.indexOf('\n');
      const language =
        firstNewline >= 0 ? segment.slice(0, firstNewline).trim() : 'text';
      const code =
        firstNewline >= 0 ? segment.slice(firstNewline + 1).replace(/\n$/, '') : segment;
      blocks.push(<CodeBlock key={`code-${segIdx}`} language={language} code={code} />);
      return;
    }

    const lines = segment.split('\n');
    let i = 0;
    while (i < lines.length) {
      const trimmed = lines[i].trim();

      if (!trimmed) {
        blocks.push(<div key={`sp-${segIdx}-${i}`} className="h-1.5" />);
        i += 1;
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        blocks.push(
          <hr
            key={`hr-${segIdx}-${i}`}
            className="my-2 border-slate-200 dark:border-slate-800"
          />
        );
        i += 1;
        continue;
      }

      if (
        trimmed.startsWith('|') &&
        i + 1 < lines.length &&
        lines[i + 1].trim().startsWith('|')
      ) {
        const { rows, nextIndex } = parseTableBlock(lines, i);
        if (rows.length > 0) {
          const [header, ...bodyRows] = rows;
          blocks.push(
            <div
              key={`tbl-${segIdx}-${i}`}
              className="my-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <table className="w-full border-collapse text-left text-[11px]">
                <thead className="bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  <tr>
                    {header.map((cell, cIdx) => (
                      <th
                        key={cIdx}
                        className="border-b border-slate-200 dark:border-slate-800 px-2.5 py-1.5 font-semibold"
                      >
                        {renderInlineFormatting(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className="bg-white dark:bg-[#0B0F16]">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="px-2.5 py-1.5 text-slate-700 dark:text-slate-300"
                        >
                          {renderInlineFormatting(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
          i = nextIndex;
          continue;
        }
      }

      if (trimmed.startsWith('### ')) {
        blocks.push(
          <h4
            key={`h3-${segIdx}-${i}`}
            className="mt-2.5 font-display text-xs font-bold text-[#0077CC] dark:text-[#38BDF8]"
          >
            {renderInlineFormatting(trimmed.slice(4))}
          </h4>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
        const title = trimmed.replace(/^#+\s*/, '');
        blocks.push(
          <h3
            key={`h2-${segIdx}-${i}`}
            className="mt-3 font-display text-sm font-bold text-slate-950 dark:text-white"
          >
            {renderInlineFormatting(title)}
          </h3>
        );
        i += 1;
        continue;
      }

      if (trimmed.startsWith('> ')) {
        blocks.push(
          <div
            key={`q-${segIdx}-${i}`}
            className="my-1.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 px-3 py-2 text-xs italic text-slate-900 dark:text-slate-100"
          >
            {renderInlineFormatting(trimmed.slice(2))}
          </div>
        );
        i += 1;
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        blocks.push(
          <div
            key={`ul-${segIdx}-${i}`}
            className="flex items-start gap-2 pl-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
          >
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0077CC] dark:bg-[#38BDF8]" />
            <span>{renderInlineFormatting(trimmed.replace(/^[-*]\s+/, ''))}</span>
          </div>
        );
        i += 1;
        continue;
      }

      const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (numMatch) {
        blocks.push(
          <div
            key={`ol-${segIdx}-${i}`}
            className="flex items-start gap-2 pl-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
          >
            <span className="font-mono text-[11px] font-semibold text-[#0077CC] dark:text-[#38BDF8] shrink-0">
              {numMatch[1]}
            </span>
            <span>{renderInlineFormatting(numMatch[2])}</span>
          </div>
        );
        i += 1;
        continue;
      }

      blocks.push(
        <p
          key={`p-${segIdx}-${i}`}
          className="text-xs leading-relaxed text-slate-700 dark:text-slate-200"
        >
          {renderInlineFormatting(lines[i])}
        </p>
      );
      i += 1;
    }
  });

  return <div className="space-y-1">{blocks}</div>;
};
