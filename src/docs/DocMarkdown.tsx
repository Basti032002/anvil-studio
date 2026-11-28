import { invoke } from "@tauri-apps/api/core";
import { Fragment, ReactNode } from "react";

/** Markdown für die Dokumentation – sicher (kein HTML), mit Tabellen, Hinweisboxen und [[Seiten-Links]]. */

const openExternal = (url: string) => invoke("open_url", { url }).catch(() => {});

export const headingId = (s: string) =>
  "h-" +
  s
    .toLowerCase()
    .replace(/[*`_[\]]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

/** Überschriften (## und ###) für „Auf dieser Seite“ */
export function outline(body: string): { level: number; text: string; id: string }[] {
  const out: { level: number; text: string; id: string }[] = [];
  let inCode = false;
  for (const l of body.split("\n")) {
    if (l.trim().startsWith("```")) inCode = !inCode;
    if (inCode) continue;
    const m = l.match(/^(#{2,3})\s+(.*)$/);
    if (m) out.push({ level: m[1].length, text: m[2].replace(/[*`]/g, ""), id: headingId(m[2]) });
  }
  return out;
}

type LinkFn = (page: string, section?: string) => void;
type Ctx = { onLink: LinkFn; titleOf: (id: string) => string | undefined };

function inline(text: string, key: string, ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\[\[[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const s = m[0];
    const k = `${key}-${i++}`;
    if (s.startsWith("[[")) {
      const inner = s.slice(2, -2);
      const [target, label] = inner.split("|");
      const [page, section] = target.split("#");
      const title = ctx.titleOf(page.trim());
      out.push(
        <a key={k} href="#" className={title ? "doc-link" : "doc-link missing"} onClick={(e) => (e.preventDefault(), ctx.onLink(page.trim(), section?.trim()))}>
          {label?.trim() || (section ? `${title ?? page} › ${section}` : title ?? page)}
        </a>,
      );
    } else if (s.startsWith("**")) out.push(<strong key={k}>{inline(s.slice(2, -2), k, ctx)}</strong>);
    else if (s.startsWith("`")) out.push(<code key={k}>{s.slice(1, -1)}</code>);
    else if (s.startsWith("[")) {
      const label = s.slice(1, s.indexOf("]("));
      const url = m[2];
      out.push(
        <a key={k} href={url} onClick={(e) => (e.preventDefault(), openExternal(url))}>
          {label}
        </a>,
      );
    } else out.push(<em key={k}>{inline(s.slice(1, -1), k, ctx)}</em>);
    last = m.index + s.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (l: string) =>
  l
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());

const BLOCK_START = /^(#{1,3}\s|```|>|\s*([-*+]|\d+[.)])\s+|\|)/;

export default function DocMarkdown({ text, onLink, titleOf, skipTitle }: { text: string; onLink: LinkFn; titleOf: (id: string) => string | undefined; skipTitle?: boolean }) {
  const ctx: Ctx = { onLink, titleOf };
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let n = 0;
  let first = true;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${n++}`;
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(<pre key={key}>{code.join("\n")}</pre>);
      first = false;
      continue;
    }
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      i++;
      if (h[1].length === 1 && first && skipTitle) {
        first = false;
        continue;
      }
      first = false;
      const Tag = (["h1", "h2", "h3"] as const)[h[1].length - 1];
      blocks.push(
        <Tag key={key} id={headingId(h[2])}>
          {inline(h[2], key, ctx)}
        </Tag>,
      );
      continue;
    }
    first = false;
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const r = cells(lines[i++]);
        if (r.every((c) => /^:?-{2,}:?$/.test(c))) continue;
        rows.push(r);
      }
      const [head, ...body] = rows;
      blocks.push(
        <div className="doc-table-wrap" key={key}>
          <table className="doc-table">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j}>{inline(c, `${key}-h${j}`, ctx)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>
                  {head.map((_, j) => (
                    <td key={j}>{inline(r[j] ?? "", `${key}-${ri}-${j}`, ctx)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={key}>
          {items.map((it, j) => (
            <li key={j}>{inline(it, `${key}-${j}`, ctx)}</li>
          ))}
        </List>,
      );
      continue;
    }
    if (line.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) q.push(lines[i++].replace(/^>\s?/, ""));
      let txt = q.join(" ").trim();
      let kind = "info";
      if (/^(⚠️?|!)/.test(txt)) (kind = "warn"), (txt = txt.replace(/^(⚠️?|!)\s*/, ""));
      else if (/^💡/.test(txt)) (kind = "tip"), (txt = txt.replace(/^💡\s*/, ""));
      else if (/^ℹ️?/.test(txt)) txt = txt.replace(/^ℹ️?\s*/, "");
      blocks.push(
        <div key={key} className={`doc-callout ${kind}`}>
          <span className="doc-callout-icon">{kind === "warn" ? "!" : kind === "tip" ? "✦" : "i"}</span>
          <div>{inline(txt, key, ctx)}</div>
        </div>,
      );
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={key} />);
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i])) para.push(lines[i++]);
    if (para.length === 0) {
      i++;
      continue;
    }
    blocks.push(
      <p key={key}>
        {para.map((l, j) => (
          <Fragment key={j}>
            {j > 0 && " "}
            {inline(l, `${key}-${j}`, ctx)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className="doc-md">{blocks}</div>;
}
