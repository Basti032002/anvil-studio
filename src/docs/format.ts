// Speicherformat der Dokumentation: Markdown mit ein paar Erweiterungen.
//
//   # / ## / ###            Überschriften
//   **fett** *kursiv* ++unterstrichen++ ~~durchgestrichen~~ `Code` {{Strg N}} (Taste)
//   {color:#e8a33d}Text{/color}   {mark:#e8a33d}Text{/mark}   Farbe / Markierung
//   [[seiten-id#Abschnitt|Text]]  [Text](https://…)         Links
//   - Liste   1. Liste   :::steps … :::   | Tabelle |   ---   ``` Code ```
//   > [!tip] Text  (tip, info, warn, danger, example)   – Hinweisboxen
//   ![Bildunterschrift](ws:/docs-img/….png){medium left}  – Bilder (small, medium, wide · left, center)
//
// mdToHtml erzeugt daraus *sicheres* HTML: aller Text wird maskiert, nur bekannte Tags,
// Farben nur als #rrggbb, Links nur http(s), Bilder nur aus erlaubten Quellen.
// htmlToMd liest das HTML des visuellen Editors wieder zurück.

export type CalloutKind = "tip" | "info" | "warn" | "danger" | "example";
export const CALLOUTS: { kind: CalloutKind; label: string; desc: string }[] = [
  { kind: "tip", label: "Tipp", desc: "Nützlicher Kniff" },
  { kind: "info", label: "Hinweis", desc: "Zusätzliche Info" },
  { kind: "warn", label: "Warnung", desc: "Darauf achten" },
  { kind: "danger", label: "Wichtig", desc: "Kann Welten oder Daten kaputt machen" },
  { kind: "example", label: "Beispiel", desc: "Fertiges Beispiel zum Nachbauen" },
];
const CALLOUT_LABEL: Record<CalloutKind, string> = Object.fromEntries(CALLOUTS.map((c) => [c.kind, c.label])) as Record<CalloutKind, string>;

let workshopBase = "";
/** Adresse des Workshop-Servers für Bilder mit ws:/… */
export function setDocsImageBase(url: string) {
  workshopBase = url.replace(/\/+$/, "");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const HEX = /^#[0-9a-fA-F]{6}$/;

export const headingId = (s: string) =>
  "h-" +
  s
    .toLowerCase()
    .replace(/\{\/?(color|mark)[^}]*\}|[*`_~+[\]{}]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

/** Bildquelle prüfen und auflösen; null = nicht erlaubt */
export function resolveImage(src: string): string | null {
  const s = src.trim();
  if (/^ws:\/docs-img\/[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(s)) return workshopBase ? workshopBase + s.slice(3) : null;
  if (/^app:\/docs\/[a-z0-9/_-]+\.(png|svg|jpg|webp)$/.test(s)) return s.slice(4);
  if (/^https:\/\/[^\s"'<>()]+$/.test(s)) return s;
  if (/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 3_000_000) return s;
  return null;
}

type Ctx = { titleOf: (id: string) => string | undefined; editor: boolean };

// ---------------------------------------------------------------- Inline
function inline(text: string, ctx: Ctx): string {
  let out = "";
  let i = 0;
  const pair = (open: string, close: string): [string, number] | null => {
    if (!text.startsWith(open, i)) return null;
    const end = text.indexOf(close, i + open.length);
    if (end <= i + open.length - 1 || end === i + open.length) return null;
    return [text.slice(i + open.length, end), end + close.length];
  };
  while (i < text.length) {
    const c = text[i];
    let m: [string, number] | null;
    if (c === "\\" && text[i + 1] && "*_`~+[]{}\\|#!>-".includes(text[i + 1])) {
      out += esc(text[i + 1]);
      i += 2;
      continue;
    }
    if (c === "*" && (m = pair("**", "**"))) {
      out += `<strong>${inline(m[0], ctx)}</strong>`;
      i = m[1];
      continue;
    }
    if (c === "*" && text[i + 1] !== " " && (m = pair("*", "*"))) {
      out += `<em>${inline(m[0], ctx)}</em>`;
      i = m[1];
      continue;
    }
    if (c === "+" && (m = pair("++", "++"))) {
      out += `<u>${inline(m[0], ctx)}</u>`;
      i = m[1];
      continue;
    }
    if (c === "~" && (m = pair("~~", "~~"))) {
      out += `<s>${inline(m[0], ctx)}</s>`;
      i = m[1];
      continue;
    }
    if (c === "`" && (m = pair("`", "`"))) {
      out += `<code>${esc(m[0])}</code>`;
      i = m[1];
      continue;
    }
    if (c === "{" && (m = pair("{{", "}}"))) {
      out += `<kbd>${esc(m[0])}</kbd>`;
      i = m[1];
      continue;
    }
    if (c === "{") {
      const cm = /^\{(color|mark)(?::(#[0-9a-fA-F]{6}))?\}/.exec(text.slice(i));
      if (cm) {
        const close = `{/${cm[1]}}`;
        const end = text.indexOf(close, i + cm[0].length);
        if (end > 0) {
          const inner = inline(text.slice(i + cm[0].length, end), ctx);
          const col = cm[2] && HEX.test(cm[2]) ? cm[2] : "";
          out += cm[1] === "color" ? (col ? `<span style="color:${col}">${inner}</span>` : inner) : `<mark${col ? ` style="background-color:${col}55"` : ""} data-color="${col}">${inner}</mark>`;
          i = end + close.length;
          continue;
        }
      }
    }
    if (c === "[" && text[i + 1] === "[" && (m = pair("[[", "]]"))) {
      const [target, label] = m[0].split("|");
      const [page, section] = target.split("#").map((x) => x.trim());
      const title = ctx.titleOf(page);
      const shown = label?.trim() || (section ? `${title ?? page} › ${section}` : title ?? page);
      out += `<a href="#" class="${title ? "doc-link" : "doc-link missing"}" data-page="${esc(page)}"${section ? ` data-section="${esc(section)}"` : ""}>${esc(shown)}</a>`;
      i = m[1];
      continue;
    }
    if (c === "[") {
      const lm = /^\[([^\]]+)\]\((https?:\/\/[^\s)"'<>]+)\)/.exec(text.slice(i));
      if (lm) {
        out += `<a href="${esc(lm[2])}" class="ext-link" data-href="${esc(lm[2])}">${inline(lm[1], ctx)}</a>`;
        i += lm[0].length;
        continue;
      }
    }
    out += esc(c);
    i++;
  }
  return out;
}

const cells = (l: string) => {
  const s = l.trim().replace(/^\|/, "").replace(/\|$/, "");
  const out: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && s[i + 1] === "|") {
      cur += "\\|";
      i++;
    } else if (s[i] === "|") {
      out.push(cur.trim());
      cur = "";
    } else cur += s[i];
  }
  out.push(cur.trim());
  return out;
};

const ICON: Record<CalloutKind, string> = { tip: "✦", info: "i", warn: "!", danger: "!", example: "◆" };
const LEGACY: [RegExp, CalloutKind][] = [
  [/^(⚠️?|!)\s*/, "warn"],
  [/^💡\s*/, "tip"],
  [/^ℹ️?\s*/, "info"],
  [/^(❗|‼️?)\s*/, "danger"],
  [/^(🧪|🧩|📦)\s*/, "example"],
];

export function calloutHtml(kind: CalloutKind, inner: string, editor: boolean) {
  const ce = editor ? ' contenteditable="false"' : "";
  return `<div class="doc-callout ${kind}" data-kind="${kind}"><span class="doc-callout-icon"${ce}>${ICON[kind]}</span><div class="doc-callout-body"><b class="doc-callout-title"${ce}>${CALLOUT_LABEL[kind]}</b><div class="doc-callout-text">${inner || (editor ? "<br>" : "")}</div></div></div>`;
}

export function figureHtml(src: string, caption: string, size: string, align: string, editor: boolean) {
  const url = resolveImage(src);
  const sz = ["small", "medium", "wide"].includes(size) ? size : "medium";
  const al = align === "center" ? "center" : "left";
  const img = url ? `<img src="${esc(url)}" alt="${esc(caption)}" loading="lazy" draggable="false">` : `<span class="doc-fig-missing">Bild nicht verfügbar</span>`;
  return `<figure class="doc-fig ${sz} ${al}" data-src="${esc(src)}" data-size="${sz}" data-align="${al}"${editor ? ' contenteditable="false"' : ""}>${img}<figcaption${editor ? ' contenteditable="true"' : ""}>${esc(caption)}</figcaption></figure>`;
}

// ---------------------------------------------------------------- Blöcke
export function mdToHtml(md: string, opts: { titleOf: (id: string) => string | undefined; editor?: boolean; skipTitle?: boolean }): string {
  const ctx: Ctx = { titleOf: opts.titleOf, editor: !!opts.editor };
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;
  let first = true;
  const isBlockStart = (l: string) => /^(#{1,3}\s|```|>|:::|\s*([-*+]|\d+[.)])\s+|\||!\[|-{3,}\s*$)/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) code.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(code.join("\n"))}</code></pre>`);
      first = false;
      continue;
    }
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) {
      i++;
      if (h[1].length === 1 && first && opts.skipTitle) {
        first = false;
        continue;
      }
      first = false;
      const n = h[1].length;
      out.push(`<h${n} id="${headingId(h[2])}">${inline(h[2], ctx)}</h${n}>`);
      continue;
    }
    first = false;
    if (/^-{3,}\s*$/.test(line.trim())) {
      out.push("<hr>");
      i++;
      continue;
    }
    const fig = /^!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([a-z ]*)\})?\s*$/.exec(line.trim());
    if (fig) {
      const flags = (fig[3] ?? "").split(/\s+/);
      out.push(figureHtml(fig[2], fig[1], flags.find((f) => ["small", "medium", "wide"].includes(f)) ?? "medium", flags.includes("center") ? "center" : "left", ctx.editor));
      i++;
      continue;
    }
    if (line.trim() === ":::steps") {
      const items: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        const l = lines[i++].trim().replace(/^([-*+]|\d+[.)])\s+/, "");
        if (l) items.push(l);
      }
      i++;
      out.push(`<ol class="doc-steps">${items.map((it) => `<li>${inline(it, ctx)}</li>`).join("")}</ol>`);
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const r = cells(lines[i++]);
        if (r.every((c) => /^:?-{2,}:?$/.test(c))) continue;
        rows.push(r);
      }
      const [head, ...body] = rows;
      const cols = Math.max(...rows.map((r) => r.length));
      const row = (r: string[], tag: string) => `<tr>${Array.from({ length: cols }, (_, j) => `<${tag}>${inline((r[j] ?? "").replace(/\\\|/g, "|"), ctx) || (ctx.editor ? "<br>" : "")}</${tag}>`).join("")}</tr>`;
      out.push(`<div class="doc-table-wrap"><table class="doc-table"><thead>${row(head, "th")}</thead><tbody>${body.map((r) => row(r, "td")).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, ""));
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((it) => `<li>${inline(it, ctx)}</li>`).join("")}</${tag}>`);
      continue;
    }
    if (line.startsWith(">")) {
      const q: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) q.push(lines[i++].replace(/^>\s?/, ""));
      let txt = q.join("\n").trim();
      let kind: CalloutKind = "info";
      const tag = /^\[!(tip|info|warn|danger|example)\]\s*/i.exec(txt);
      if (tag) {
        kind = tag[1].toLowerCase() as CalloutKind;
        txt = txt.slice(tag[0].length);
      } else
        for (const [re, k] of LEGACY)
          if (re.test(txt)) {
            kind = k;
            txt = txt.replace(re, "");
            break;
          }
      const inner = txt
        .split(/\n\s*\n/)
        .map((p) => p.split("\n").map((l) => inline(l.replace(/\\$/, ""), ctx)).join(" "))
        .join("<br><br>");
      out.push(calloutHtml(kind, inner, ctx.editor));
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) para.push(lines[i++]);
    if (!para.length) {
      out.push(`<p>${inline(lines[i++], ctx)}</p>`);
      continue;
    }
    out.push(`<p>${para.map((l, j) => inline(l.replace(/\\$/, ""), ctx) + (j < para.length - 1 ? (l.endsWith("\\") ? "<br>" : " ") : "")).join("")}</p>`);
  }
  return out.join("\n");
}

/** Überschriften (## und ###) für „Auf dieser Seite“ */
export function outline(body: string): { level: number; text: string; id: string }[] {
  const out: { level: number; text: string; id: string }[] = [];
  let inCode = false;
  for (const l of body.split("\n")) {
    if (l.trim().startsWith("```")) inCode = !inCode;
    if (inCode) continue;
    const m = /^(#{2,3})\s+(.*)$/.exec(l);
    if (m) out.push({ level: m[1].length, text: plain(m[2]), id: headingId(m[2]) });
  }
  return out;
}

/** Text ohne Formatierung (für Überschriften, Suche, Lesezeit) */
export function plain(s: string) {
  return s
    .replace(/\{\/?(color|mark)[^}]*\}/g, "")
    .replace(/\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (_, p, sec, l) => l ?? sec ?? p)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)(\{[^}]*\})?/g, "$1")
    .replace(/\{\{([^}]+)\}\}/g, "$1")
    .replace(/(\*\*|\*|\+\+|~~|`)/g, "")
    .replace(/^>\s?\[![a-z]+\]\s*/gim, "")
    .replace(/^[#>|:-]+\s?/gm, "");
}

export const readMinutes = (body: string) => Math.max(1, Math.round(plain(body).split(/\s+/).filter(Boolean).length / 170));

// ---------------------------------------------------------------- HTML → Markdown (Editor)
const rgbHex = (v: string): string => {
  v = v.trim();
  if (HEX.test(v)) return v.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) return ("#" + [...v.slice(1)].map((c) => c + c).join("")).toLowerCase();
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);
  if (!m) return "";
  return "#" + [m[1], m[2], m[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("");
};

const escMd = (s: string) => s.replace(/([*`~\\]|\+\+|\{\{|\[\[)/g, (m) => (m.length > 1 ? "\\" + m[0] + m.slice(1) : "\\" + m));

function inlineMd(node: Node): string {
  let out = "";
  node.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) {
      out += escMd((n.textContent ?? "").replace(/ /g, " ").replace(/\s*\n\s*/g, " "));
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as HTMLElement;
    const tag = el.tagName;
    const inner = () => inlineMd(el);
    const wrap = (a: string, b = a) => {
      const s = inner();
      if (!s.trim()) return s;
      const lead = s.match(/^\s*/)![0];
      const trail = s.match(/\s*$/)![0];
      return lead + a + s.trim() + b + trail;
    };
    if (el.getAttribute("contenteditable") === "false" && el.closest(".doc-callout")) return;
    let s: string;
    if (tag === "BR") s = "\\\n";
    else if (tag === "STRONG" || tag === "B") s = wrap("**");
    else if (tag === "EM" || tag === "I") s = wrap("*");
    else if (tag === "U") s = wrap("++");
    else if (tag === "S" || tag === "STRIKE" || tag === "DEL") s = wrap("~~");
    else if (tag === "CODE") s = "`" + (el.textContent ?? "").replace(/`/g, "") + "`";
    else if (tag === "KBD") s = "{{" + (el.textContent ?? "").replace(/[{}]/g, "") + "}}";
    else if (tag === "A" && el.dataset.page) {
      const target = el.dataset.page + (el.dataset.section ? "#" + el.dataset.section : "");
      s = `[[${target}|${(el.textContent ?? "").replace(/[\]|]/g, "")}]]`;
    } else if (tag === "A" && /^https?:\/\//.test(el.dataset.href ?? el.getAttribute("href") ?? "")) s = `[${inner()}](${el.dataset.href ?? el.getAttribute("href")})`;
    else if (tag === "MARK") {
      const c = el.dataset.color || rgbHex(el.style.backgroundColor);
      s = wrap(c ? `{mark:${c.slice(0, 7)}}` : "{mark}", "{/mark}");
    } else s = inner();
    // Farbe/Markierung per Stil (execCommand foreColor / hiliteColor, <font color>).
    // Chrome setzt beim Entfernen von Fett eine „normale“ Schrift mit der Standardfarbe – die ignorieren wir.
    const unbold = el.style?.fontWeight === "normal" || el.style?.fontWeight === "400";
    if (tag !== "MARK" && !unbold) {
      const col = rgbHex(el.style?.color || el.getAttribute("color") || "");
      const bg = rgbHex(el.style?.backgroundColor || "");
      if (bg && s.trim()) s = `{mark:${bg}}${s}{/mark}`;
      if (col && s.trim()) s = `{color:${col}}${s}{/color}`;
      if ((el.style?.fontWeight === "bold" || Number(el.style?.fontWeight) >= 600) && tag === "SPAN" && s.trim()) s = `**${s}**`;
      if (el.style?.fontStyle === "italic" && tag === "SPAN" && s.trim()) s = `*${s}*`;
    }
    out += s;
  });
  return out;
}

const clean = (s: string) => s.replace(/\\\n$/, "").replace(/[ \t]+$/g, "");
/** Absatz, der wie ein Block-Anfang aussieht, maskieren */
const para = (s: string) => (/^(#|>|-|\||!\[|:::)/.test(s) ? "\\" + s : s);

export function htmlToMd(root: HTMLElement): string {
  const blocks: string[] = [];
  let loose: Node[] = [];
  const flushLoose = () => {
    if (!loose.length) return;
    const div = document.createElement("div");
    loose.forEach((n) => div.appendChild(n.cloneNode(true)));
    const s = clean(inlineMd(div)).trim();
    if (s) blocks.push(para(s));
    loose = [];
  };
  const listMd = (el: HTMLElement, ordered: boolean) =>
    [...el.children]
      .filter((li) => li.tagName === "LI")
      .map((li, j) => (ordered ? `${j + 1}. ` : "- ") + clean(inlineMd(li)).replace(/\\\n/g, " ").trim())
      .join("\n");
  const block = (el: HTMLElement) => {
    const tag = el.tagName;
    if (/^H[1-6]$/.test(tag)) {
      const n = Math.min(3, Number(tag[1]));
      const s = clean(inlineMd(el)).replace(/\\\n/g, " ").trim();
      if (s) blocks.push("#".repeat(n) + " " + s);
    } else if (tag === "UL") blocks.push(listMd(el, false));
    else if (tag === "OL" && el.classList.contains("doc-steps")) {
      const items = [...el.children].filter((li) => li.tagName === "LI").map((li) => clean(inlineMd(li)).replace(/\\\n/g, " ").trim());
      blocks.push(":::steps\n" + items.join("\n") + "\n:::");
    } else if (tag === "OL") blocks.push(listMd(el, true));
    else if (tag === "HR") blocks.push("---");
    else if (tag === "PRE") blocks.push("```\n" + (el.textContent ?? "").replace(/```/g, "ˋˋˋ") + "\n```");
    else if (tag === "FIGURE") {
      const src = el.dataset.src ?? "";
      if (!src) return;
      const cap = (el.querySelector("figcaption")?.textContent ?? "").replace(/[\]\n]/g, " ").trim();
      blocks.push(`![${cap}](${src}){${el.dataset.size ?? "medium"} ${el.dataset.align ?? "left"}}`);
    } else if (el.classList.contains("doc-callout")) {
      const kind = (el.dataset.kind ?? "info") as CalloutKind;
      const text = el.querySelector(".doc-callout-text") as HTMLElement | null;
      const s = clean(inlineMd(text ?? el)).trim().replace(/\\\n\\\n/g, "\n>\n> ").replace(/\\\n/g, "\\\n> ");
      blocks.push(`> [!${kind}] ${s}`);
    } else if (el.classList.contains("doc-table-wrap") || tag === "TABLE") {
      const table = tag === "TABLE" ? el : el.querySelector("table");
      if (!table) return;
      const rows = [...table.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => clean(inlineMd(c)).replace(/\\\n/g, " ").replace(/\|/g, "\\|").trim()));
      if (!rows.length) return;
      const cols = Math.max(...rows.map((r) => r.length));
      const line = (r: string[]) => "| " + Array.from({ length: cols }, (_, j) => r[j] || " ").join(" | ") + " |";
      blocks.push([line(rows[0]), "|" + Array.from({ length: cols }, () => "---").join("|") + "|", ...rows.slice(1).map(line)].join("\n"));
    } else if (tag === "BLOCKQUOTE") {
      blocks.push("> [!info] " + clean(inlineMd(el)).trim());
    } else if (tag === "DIV" && [...el.children].some((c) => /^(P|DIV|H[1-6]|UL|OL|TABLE|FIGURE|PRE|HR)$/.test(c.tagName))) {
      el.childNodes.forEach(visit);
    } else {
      const s = clean(inlineMd(el)).trim();
      if (s) blocks.push(para(s));
    }
  };
  const visit = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE || (n.nodeType === Node.ELEMENT_NODE && /^(SPAN|B|STRONG|I|EM|U|S|CODE|KBD|A|MARK|FONT|BR)$/.test((n as HTMLElement).tagName))) {
      loose.push(n);
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    flushLoose();
    block(n as HTMLElement);
  };
  root.childNodes.forEach(visit);
  flushLoose();
  return blocks.join("\n\n").trim() + "\n";
}
