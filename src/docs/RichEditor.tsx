// Visueller Editor für Doku-Seiten („wie in Word“). Gespeichert wird weiterhin Markdown
// (siehe format.ts) – der Umschalter „Markdown“ zeigt den Text direkt.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { texLibApi } from "../api";
import { t } from "../i18n";
import { BookIcon, ImageIcon, PlusIcon, SearchIcon, TrashIcon, UploadIcon } from "../icons";
import { toast } from "../state";
import { wsApi } from "../workshop";
import { CALLOUTS, type CalloutKind, calloutHtml, figureHtml, htmlToMd, mdToHtml, outline } from "./format";
import type { DocPage } from "./store";

const COLORS = ["#e6e8ec", "#9aa1ac", "#6fcf5a", "#5aa2f0", "#a98bf5", "#e8a33d", "#e5534b", "#e0457b", "#2ec4b6", "#f2c94c"];
const MARKS = ["#e8a33d", "#6fcf5a", "#5aa2f0", "#a98bf5", "#e5534b"];
const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Pop = null | "color" | "image" | "link" | "box" | "slash";
type Float = null | { kind: "figure" | "callout" | "table"; el: HTMLElement };

function exec(cmd: string, arg?: string) {
  document.execCommand(cmd, false, arg);
}

/** Datei → data:-URL */
const readFile = (f: File) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(f);
  });

/** Bild auf den Workshop-Server laden → ws:/docs-img/… */
export async function uploadDocImage(dataUrl: string): Promise<string> {
  const r = (await wsApi.adminDocsImage(dataUrl)) as { url?: string };
  if (!r?.url) throw new Error(t("Hochladen fehlgeschlagen."));
  return "ws:" + r.url;
}

/** Kleine Pixel-Texturen vergrößern, damit sie in der Doku scharf bleiben */
async function upscale(b64: string, target = 256): Promise<string> {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const f = Math.max(1, Math.floor(target / Math.max(img.width, img.height)));
  const c = document.createElement("canvas");
  c.width = img.width * f;
  c.height = img.height * f;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

export default function RichEditor({ value, onChange, pages, resetKey }: { value: string; onChange: (md: string) => void; pages: DocPage[]; resetKey: string }) {
  const [mode, setMode] = useState<"visual" | "md">("visual");
  const ed = useRef<HTMLDivElement>(null);
  const last = useRef<string>("");
  const timer = useRef<number>();
  const saved = useRef<Range | null>(null);
  const [pop, setPop] = useState<Pop>(null);
  const [popAt, setPopAt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [state, setState] = useState({ block: "p", bold: false, italic: false, underline: false, strike: false });
  const [float, setFloat] = useState<Float>(null);
  const [, force] = useState(0);
  const titleOf = (id: string) => pages.find((p) => p.id === id)?.title;

  // Inhalt setzen, wenn eine andere Seite gewählt wird oder der Markdown-Text von außen kommt
  useLayoutEffect(() => {
    if (mode !== "visual" || !ed.current) return;
    if (value === last.current && ed.current.innerHTML) return;
    ed.current.innerHTML = mdToHtml(value, { titleOf, editor: true }) || "<p><br></p>";
    last.current = value;
    setFloat(null);
  }, [value, resetKey, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const emit = (now = false) => {
    window.clearTimeout(timer.current);
    const run = () => {
      if (!ed.current) return;
      const md = htmlToMd(ed.current);
      last.current = md;
      onChange(md);
    };
    if (now) run();
    else timer.current = window.setTimeout(run, 180);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Zustand der Werkzeugleiste + schwebende Leisten (Bild, Hinweisbox, Tabelle)
  useEffect(() => {
    const on = () => {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || !ed.current?.contains(sel.anchorNode)) return;
      let n: Node | null = sel.anchorNode;
      let block = "p";
      let fl: Float = null;
      while (n && n !== ed.current) {
        if (n.nodeType === 1) {
          const el = n as HTMLElement;
          if (/^H[1-3]$/.test(el.tagName) && block === "p") block = el.tagName.toLowerCase();
          if (el.classList.contains("doc-callout") && !fl) fl = { kind: "callout", el };
          if (el.tagName === "TABLE" && !fl) fl = { kind: "table", el };
          if (el.tagName === "FIGURE" && !fl) fl = { kind: "figure", el };
        }
        n = n.parentNode;
      }
      setState({ block, bold: document.queryCommandState("bold"), italic: document.queryCommandState("italic"), underline: document.queryCommandState("underline"), strike: document.queryCommandState("strikeThrough") });
      setFloat((f) => (f?.kind === "figure" && fl === null ? f : fl));
    };
    document.addEventListener("selectionchange", on);
    return () => document.removeEventListener("selectionchange", on);
  }, []);

  const keep = (e: React.MouseEvent) => e.preventDefault();
  const saveSel = () => {
    const sel = window.getSelection();
    saved.current = sel && sel.rangeCount && ed.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null;
  };
  const restore = () => {
    const sel = window.getSelection();
    // Auswahl liegt noch im Editor (Werkzeugleiste behält den Fokus) → nichts tun
    if (sel && sel.rangeCount && ed.current?.contains(sel.anchorNode) && document.activeElement === ed.current) return;
    ed.current?.focus({ preventScroll: true });
    if (saved.current && sel) {
      sel.removeAllRanges();
      sel.addRange(saved.current);
    } else if (ed.current && sel) {
      // ans Ende setzen
      const r = document.createRange();
      r.selectNodeContents(ed.current);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  };
  const selHtml = () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return "";
    const div = document.createElement("div");
    div.appendChild(sel.getRangeAt(0).cloneContents());
    return div.innerHTML;
  };
  const selText = () => window.getSelection()?.toString() ?? "";
  const run = (f: () => void) => {
    restore();
    exec("styleWithCSS", "false");
    f();
    emit();
    force((x) => x + 1);
  };
  /** Block (Hinweisbox, Bild, Tabelle …) hinter den aktuellen Absatz setzen – leerer Absatz wird ersetzt */
  const insertBlock = (html: string, focus?: string) => {
    const root = ed.current;
    if (!root) return;
    restore();
    const sel = window.getSelection();
    let top: Node | null = sel && sel.rangeCount && root.contains(sel.anchorNode) ? sel.anchorNode : null;
    while (top && top.parentNode !== root) top = top.parentNode;
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    const nodes = [...tmp.childNodes];
    if (!nodes.length) return;
    const first = nodes[0] as HTMLElement;
    const topEl = top as HTMLElement | null;
    if (topEl && topEl.tagName === "P" && !(topEl.textContent ?? "").trim() && !topEl.querySelector("img")) topEl.replaceWith(...nodes);
    else if (topEl) topEl.after(...nodes);
    else root.append(...nodes);
    const lastNode = nodes[nodes.length - 1];
    if (!lastNode.nextSibling) lastNode.after(Object.assign(document.createElement("p"), { innerHTML: "<br>" }));
    // Cursor setzen
    const target = (focus && first.querySelector?.(focus)) || (lastNode.nextSibling as HTMLElement | null);
    if (target && sel) {
      const r = document.createRange();
      r.selectNodeContents(target);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
    }
    emit();
    force((x) => x + 1);
  };
  const openPop = (p: Pop, e: React.MouseEvent | { currentTarget: Element }) => {
    saveSel();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopAt({ x: Math.min(r.left, window.innerWidth - 400), y: r.bottom + 6 });
    setPop(pop === p ? null : p);
  };

  const setBlock = (tag: string) => run(() => exec("formatBlock", `<${tag}>`));
  const toggleSteps = () =>
    run(() => {
      const sel = window.getSelection();
      let n: Node | null = sel?.anchorNode ?? null;
      while (n && n !== ed.current && (n as HTMLElement).tagName !== "OL") n = n.parentNode;
      if (!n || n === ed.current) {
        exec("insertOrderedList");
        n = window.getSelection()?.anchorNode ?? null;
        while (n && n !== ed.current && (n as HTMLElement).tagName !== "OL") n = n.parentNode;
      }
      if (n && n !== ed.current) (n as HTMLElement).classList.toggle("doc-steps");
    });
  const insertCallout = (kind: CalloutKind) => {
    setPop(null);
    restore();
    const inner = selHtml();
    if (inner) exec("delete");
    insertBlock(calloutHtml(kind, inner, true), ".doc-callout-text");
  };
  const insertTable = () => {
    const row = (tag: string) => `<tr>${[0, 1, 2].map(() => `<${tag}><br></${tag}>`).join("")}</tr>`;
    insertBlock(`<div class="doc-table-wrap"><table class="doc-table"><thead>${row("th")}</thead><tbody>${row("td")}${row("td")}</tbody></table></div>`, "th");
  };

  // Tastatur: Kürzel und „/“-Menü
  const onKeyDown = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "b") (e.preventDefault(), run(() => exec("bold")));
    else if (mod && e.key.toLowerCase() === "i") (e.preventDefault(), run(() => exec("italic")));
    else if (mod && e.key.toLowerCase() === "u") (e.preventDefault(), run(() => exec("underline")));
    else if (e.key === "/" && !mod) {
      const sel = window.getSelection();
      let n: Node | null = sel?.anchorNode ?? null;
      while (n && n.parentNode !== ed.current) n = n.parentNode;
      if (n && !(n.textContent ?? "").trim() && !(n as HTMLElement).closest?.(".doc-callout,table,figure")) {
        e.preventDefault();
        saveSel();
        const r = sel!.getRangeAt(0).getBoundingClientRect();
        const box = (n as HTMLElement).getBoundingClientRect?.() ?? r;
        setPopAt({ x: (r.left || box.left) + 2, y: (r.bottom || box.bottom) + 6 });
        setPop("slash");
      }
    }
  };
  const onPaste = async (e: React.ClipboardEvent) => {
    const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
    e.preventDefault();
    if (file) {
      saveSel();
      try {
        const src = await uploadDocImage(await readFile(file));
        insertBlock(figureHtml(src, "", "medium", "left", true));
      } catch (err) {
        toast(String(err), "error");
      }
      return;
    }
    exec("insertText", e.clipboardData.getData("text/plain"));
    emit();
  };
  const onDrop = async (e: React.DragEvent) => {
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    const pos = (document as Document & { caretRangeFromPoint?: (x: number, y: number) => Range | null }).caretRangeFromPoint?.(e.clientX, e.clientY);
    if (pos) saved.current = pos;
    try {
      const src = await uploadDocImage(await readFile(file));
      insertBlock(figureHtml(src, "", "medium", "left", true));
    } catch (err) {
      toast(String(err), "error");
    }
  };
  const onClick = (e: React.MouseEvent) => {
    const fig = (e.target as HTMLElement).closest("figure") as HTMLElement | null;
    if (fig && !(e.target as HTMLElement).closest("figcaption")) setFloat({ kind: "figure", el: fig });
    const a = (e.target as HTMLElement).closest("a");
    if (a) e.preventDefault();
  };

  const tb = (label: React.ReactNode, tip: string, act: () => void, active = false, cls = "") => (
    <button type="button" className={(active ? "rte-btn active " : "rte-btn ") + cls} data-tip={tip} aria-label={tip} onMouseDown={keep} onClick={act}>
      {label}
    </button>
  );

  return (
    <div className="rte">
      <div className="rte-bar" role="toolbar" aria-label={t("Formatierung")}>
        {mode === "visual" ? (
          <>
            <select className="rte-block" value={state.block} onMouseDown={saveSel} onChange={(e) => setBlock(e.target.value)} aria-label={t("Absatzformat")}>
              <option value="p">{t("Text")}</option>
              <option value="h1">{t("Titel")}</option>
              <option value="h2">{t("Überschrift")}</option>
              <option value="h3">{t("Unterüberschrift")}</option>
            </select>
            <span className="rte-sep" />
            {tb(<b>B</b>, t("Fett · Strg B"), () => run(() => exec("bold")), state.bold)}
            {tb(<i className="rte-i">I</i>, t("Kursiv · Strg I"), () => run(() => exec("italic")), state.italic)}
            {tb(<u>U</u>, t("Unterstrichen · Strg U"), () => run(() => exec("underline")), state.underline)}
            {tb(<s>S</s>, t("Durchgestrichen"), () => run(() => exec("strikeThrough")), state.strike)}
            {tb(<span className="mono">{"</>"}</span>, t("Code"), () => run(() => exec("insertHTML", `<code>${escHtml(selText() || "code")}</code>&#8203;`)))}
            <span className="rte-sep" />
            <button type="button" className={pop === "color" ? "rte-btn active" : "rte-btn"} data-tip={t("Textfarbe & Markierung")} onMouseDown={keep} onClick={(e) => openPop("color", e)}>
              <span className="rte-a">
                A<span className="rte-a-bar" />
              </span>
            </button>
            <span className="rte-sep" />
            {tb("•≡", t("Aufzählung"), () => run(() => exec("insertUnorderedList")))}
            {tb("1≡", t("Nummerierte Liste"), () => run(() => exec("insertOrderedList")))}
            {tb(<span className="rte-steps-ic">①</span>, t("Schritt-für-Schritt"), toggleSteps)}
            <span className="rte-sep" />
            <button type="button" className={pop === "link" ? "rte-btn active" : "rte-btn"} data-tip={t("Link")} onMouseDown={keep} onClick={(e) => openPop("link", e)}>
              🔗
            </button>
            <button type="button" className={pop === "image" ? "rte-btn active" : "rte-btn"} data-tip={t("Bild einfügen")} onMouseDown={keep} onClick={(e) => openPop("image", e)}>
              <ImageIcon size={14} />
            </button>
            {tb("▦", t("Tabelle"), insertTable)}
            {tb(<kbd className="rte-kbd">⌨</kbd>, t("Taste / Tastenkürzel"), () => run(() => exec("insertHTML", `<kbd>${escHtml(selText() || "Strg")}</kbd>&#8203;`)))}
            <span className="rte-sep" />
            <button type="button" className={pop === "box" ? "rte-box active" : "rte-box"} onMouseDown={keep} onClick={(e) => openPop("box", e)}>
              ✦ {t("Hinweisbox")} ▾
            </button>
          </>
        ) : (
          <span className="muted small rte-mdhint">{t("# Titel · ## Abschnitt · **fett** · {color:#e8a33d}Farbe{/color} · > [!tip] Tipp · ![Bild](…) · [[seiten-id#Abschnitt]]")}</span>
        )}
        <span className="grow" />
        <div className="rte-mode" role="radiogroup" aria-label={t("Ansicht")}>
          <button type="button" role="radio" aria-checked={mode === "visual"} className={mode === "visual" ? "active" : ""} onClick={() => (mode === "md" ? setMode("visual") : null)}>
            {t("Editor")}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === "md"}
            className={mode === "md" ? "active" : ""}
            onClick={() => {
              if (mode === "visual") {
                emit(true);
                setMode("md");
              }
            }}
          >
            {t("Markdown")}
          </button>
        </div>
      </div>

      {mode === "visual" ? (
        <div className="rte-scroll" onScroll={() => force((x) => x + 1)}>
          <div
            ref={ed}
            className="doc-md rte-doc"
            contentEditable
            suppressContentEditableWarning
            spellCheck
            onInput={() => emit()}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            onDrop={onDrop}
            onClick={onClick}
            onBlur={() => emit(true)}
            data-placeholder={t("Schreib los – tippe / für Bild, Tabelle, Hinweisbox …")}
          />
          {float && ed.current?.contains(float.el) && <FloatBar float={float} onChange={() => (emit(), force((x) => x + 1))} onReplaceImage={(e) => openPop("image", e)} onClose={() => setFloat(null)} />}
        </div>
      ) : (
        <textarea className="rte-md mono" value={value} spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      )}

      {pop &&
        createPortal(
          <PopLayer
            pop={pop}
            at={popAt}
            pages={pages}
            selectedText={saved.current?.toString() ?? ""}
            replaceFigure={float?.kind === "figure" ? float.el : null}
            onClose={() => {
              const p = pop;
              setPop(null);
              if (p === "slash") {
                restore();
              }
            }}
            onColor={(c) => (setPop(null), run(() => (exec("styleWithCSS", "true"), exec("foreColor", c))))}
            onMark={(c) => {
              setPop(null);
              restore();
              const inner = selHtml();
              if (inner) run(() => exec("insertHTML", `<mark data-color="${c}" style="background-color:${c}55">${inner}</mark>`));
            }}
            onClearFormat={() => (setPop(null), run(() => exec("removeFormat")))}
            onCallout={insertCallout}
            onLink={(html) => (setPop(null), run(() => exec("insertHTML", html)))}
            onImage={(src, caption) => {
              setPop(null);
              if (float?.kind === "figure" && ed.current?.contains(float.el)) {
                const tmp = document.createElement("div");
                tmp.innerHTML = figureHtml(src, caption || float.el.querySelector("figcaption")?.textContent || "", float.el.dataset.size ?? "medium", float.el.dataset.align ?? "left", true);
                float.el.replaceWith(tmp.firstChild!);
                setFloat(null);
                emit();
              } else insertBlock(figureHtml(src, caption, "medium", "left", true));
            }}
            onSlash={(cmd) => {
              setPop(null);
              const blocks: Record<string, () => void> = {
                h2: () => setBlock("h2"),
                h3: () => setBlock("h3"),
                ul: () => run(() => exec("insertUnorderedList")),
                ol: () => run(() => exec("insertOrderedList")),
                steps: toggleSteps,
                table: insertTable,
                hr: () => insertBlock("<hr>"),
                kbd: () => run(() => exec("insertHTML", "<kbd>Strg</kbd>&#8203;")),
                code: () => insertBlock("<pre><code>code</code></pre>", "code"),
              };
              if (cmd.startsWith("box:")) insertCallout(cmd.slice(4) as CalloutKind);
              else if (cmd === "image" || cmd === "link") {
                const r = saved.current?.getBoundingClientRect();
                setPopAt({ x: r?.left ?? popAt.x, y: (r?.bottom ?? popAt.y) + 6 });
                window.setTimeout(() => setPop(cmd), 0);
              } else blocks[cmd]?.();
            }}
          />,
          document.body,
        )}
    </div>
  );
}

function FloatBar({ float, onChange, onReplaceImage, onClose }: { float: NonNullable<Float>; onChange: () => void; onReplaceImage: (e: React.MouseEvent) => void; onClose: () => void }) {
  const el = float.el;
  const host = el.closest(".rte-scroll") as HTMLElement | null;
  if (!host) return null;
  const r = el.getBoundingClientRect();
  const h = host.getBoundingClientRect();
  const style = { left: r.left - h.left + host.scrollLeft + (float.kind === "figure" ? 0 : Math.max(0, r.width - 260)), top: r.top - h.top + host.scrollTop - 40 };
  const keep = (e: React.MouseEvent) => e.preventDefault();
  const btn = (label: React.ReactNode, tip: string, f: () => void, active = false) => (
    <button type="button" className={active ? "rte-btn active" : "rte-btn"} data-tip={tip} aria-label={tip} onMouseDown={keep} onClick={() => (f(), onChange())}>
      {label}
    </button>
  );
  if (float.kind === "figure") {
    const set = (k: "size" | "align", v: string) => {
      el.dataset[k] = v;
      el.className = `doc-fig ${el.dataset.size} ${el.dataset.align}`;
    };
    return (
      <div className="rte-float" style={style}>
        {btn("⟸", t("Links"), () => set("align", "left"), el.dataset.align !== "center")}
        {btn("≡", t("Mittig"), () => set("align", "center"), el.dataset.align === "center")}
        <span className="rte-sep" />
        {btn(t("Klein"), t("Klein"), () => set("size", "small"), el.dataset.size === "small")}
        {btn(t("Mittel"), t("Mittel"), () => set("size", "medium"), el.dataset.size === "medium")}
        {btn(t("Breit"), t("Breit"), () => set("size", "wide"), el.dataset.size === "wide")}
        <span className="rte-sep" />
        <button type="button" className="rte-btn" data-tip={t("Bild ersetzen")} onMouseDown={keep} onClick={onReplaceImage}>
          <ImageIcon size={13} />
        </button>
        {btn(<TrashIcon size={13} />, t("Bild entfernen"), () => (el.remove(), onClose()))}
      </div>
    );
  }
  if (float.kind === "callout") {
    const kind = el.dataset.kind as CalloutKind;
    return (
      <div className="rte-float" style={style}>
        {CALLOUTS.map((c) =>
          btn(<span className={`rte-kind ${c.kind}`} />, BOX_TEXT()[c.kind][0], () => {
            const text = el.querySelector(".doc-callout-text")?.innerHTML ?? "";
            const tmp = document.createElement("div");
            tmp.innerHTML = calloutHtml(c.kind, text, true);
            el.replaceWith(tmp.firstChild!);
            onClose();
          }, c.kind === kind),
        )}
        <span className="rte-sep" />
        {btn(<TrashIcon size={13} />, t("Hinweisbox entfernen"), () => (el.remove(), onClose()))}
      </div>
    );
  }
  // Tabelle
  const cell = () => {
    const sel = window.getSelection();
    let n: Node | null = sel?.anchorNode ?? null;
    while (n && !(n.nodeType === 1 && /^(TD|TH)$/.test((n as HTMLElement).tagName))) n = n.parentNode;
    return n as HTMLTableCellElement | null;
  };
  const table = el as HTMLTableElement;
  const addRow = () => {
    const c = cell();
    const tr = (c?.parentElement as HTMLTableRowElement | undefined) ?? table.rows[table.rows.length - 1];
    const n = document.createElement("tr");
    for (let i = 0; i < tr.cells.length; i++) n.appendChild(Object.assign(document.createElement("td"), { innerHTML: "<br>" }));
    if (tr.parentElement?.tagName === "THEAD") table.tBodies[0]?.prepend(n);
    else tr.after(n);
  };
  const addCol = () => {
    const idx = cell()?.cellIndex ?? table.rows[0].cells.length - 1;
    for (const tr of [...table.rows]) {
      const n = document.createElement(tr.parentElement?.tagName === "THEAD" ? "th" : "td");
      n.innerHTML = "<br>";
      tr.cells[idx] ? tr.cells[idx].after(n) : tr.appendChild(n);
    }
  };
  const delRow = () => {
    const tr = cell()?.parentElement as HTMLTableRowElement | undefined;
    if (tr && tr.parentElement?.tagName !== "THEAD") tr.remove();
  };
  const delCol = () => {
    const idx = cell()?.cellIndex;
    if (idx === undefined || table.rows[0].cells.length <= 1) return;
    for (const tr of [...table.rows]) tr.cells[idx]?.remove();
  };
  return (
    <div className="rte-float" style={style}>
      {btn(<>＋ {t("Zeile")}</>, t("Zeile einfügen"), addRow)}
      {btn(<>＋ {t("Spalte")}</>, t("Spalte einfügen"), addCol)}
      {btn(<>− {t("Zeile")}</>, t("Zeile löschen"), delRow)}
      {btn(<>− {t("Spalte")}</>, t("Spalte löschen"), delCol)}
      <span className="rte-sep" />
      {btn(<TrashIcon size={13} />, t("Tabelle entfernen"), () => ((table.closest(".doc-table-wrap") ?? table).remove(), onClose()))}
    </div>
  );
}

const SLASH = (): { cmd: string; label: string; icon: string }[] => [
  { cmd: "h2", label: t("Überschrift"), icon: "H" },
  { cmd: "h3", label: t("Unterüberschrift"), icon: "h" },
  { cmd: "ul", label: t("Aufzählung"), icon: "•" },
  { cmd: "ol", label: t("Nummerierte Liste"), icon: "1." },
  { cmd: "steps", label: t("Schritte"), icon: "①" },
  { cmd: "table", label: t("Tabelle"), icon: "▦" },
  { cmd: "image", label: t("Bild"), icon: "▣" },
  { cmd: "box:tip", label: t("Hinweisbox · Tipp"), icon: "✦" },
  { cmd: "box:info", label: t("Hinweisbox · Hinweis"), icon: "i" },
  { cmd: "box:warn", label: t("Hinweisbox · Warnung"), icon: "!" },
  { cmd: "box:danger", label: t("Hinweisbox · Wichtig"), icon: "!" },
  { cmd: "box:example", label: t("Hinweisbox · Beispiel"), icon: "◆" },
  { cmd: "link", label: t("Link zu Doku-Seite"), icon: "↗" },
  { cmd: "kbd", label: t("Tastenkürzel"), icon: "⌨" },
  { cmd: "code", label: t("Code-Block"), icon: "</>" },
  { cmd: "hr", label: t("Trennlinie"), icon: "—" },
];
const BOX_TEXT = (): Record<CalloutKind, [string, string]> => ({
  tip: [t("Tipp"), t("Nützlicher Kniff")],
  info: [t("Hinweis"), t("Zusätzliche Info")],
  warn: [t("Warnung"), t("Darauf achten")],
  danger: [t("Wichtig"), t("Kann Welten oder Daten kaputt machen")],
  example: [t("Beispiel"), t("Fertiges Beispiel zum Nachbauen")],
});

function PopLayer(p: {
  pop: NonNullable<Pop>;
  at: { x: number; y: number };
  pages: DocPage[];
  selectedText: string;
  replaceFigure: HTMLElement | null;
  onClose: () => void;
  onColor: (c: string) => void;
  onMark: (c: string) => void;
  onClearFormat: () => void;
  onCallout: (k: CalloutKind) => void;
  onLink: (html: string) => void;
  onImage: (src: string, caption: string) => void;
  onSlash: (cmd: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  useEffect(() => {
    const down = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && p.onClose();
    const key = (e: KeyboardEvent) => e.key === "Escape" && p.onClose();
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key);
    };
  }, [p]);
  const [flip, setFlip] = useState<number | null>(null);
  useLayoutEffect(() => {
    const h = ref.current?.offsetHeight ?? 0;
    setFlip(p.at.y + h > window.innerHeight - 12 ? Math.max(8, p.at.y - h - 34) : null);
  }, [p.at.y, p.pop]);
  const style = { left: Math.max(8, Math.min(p.at.x, window.innerWidth - 400)), top: flip ?? p.at.y };

  if (p.pop === "color")
    return (
      <div ref={ref} className="rte-pop" style={style} onMouseDown={(e) => e.preventDefault()}>
        <div className="rte-pop-title">{t("Textfarbe")}</div>
        <div className="rte-swatches">
          {COLORS.map((c) => (
            <button key={c} type="button" className="rte-sw" style={{ background: c }} aria-label={c} onClick={() => p.onColor(c)} />
          ))}
        </div>
        <label className="rte-custom">
          <input type="color" defaultValue="#e8a33d" onChange={(e) => p.onColor(e.target.value)} />
          <span className="muted small">{t("Eigene Farbe")}</span>
        </label>
        <div className="rte-pop-title">{t("Markierung")}</div>
        <div className="rte-swatches">
          {MARKS.map((c) => (
            <button key={c} type="button" className="rte-sw mark" style={{ background: c + "4d", borderColor: c + "80" }} aria-label={c} onClick={() => p.onMark(c)} />
          ))}
        </div>
        <button type="button" className="rte-pop-plain" onClick={p.onClearFormat}>
          × {t("Formatierung entfernen")}
        </button>
      </div>
    );

  if (p.pop === "box")
    return (
      <div ref={ref} className="rte-pop wide" style={style} onMouseDown={(e) => e.preventDefault()}>
        <div className="rte-pop-title">{t("Hinweisbox")}</div>
        {CALLOUTS.map((c) => (
          <button key={c.kind} type="button" className={`rte-boxopt ${c.kind}`} onClick={() => p.onCallout(c.kind)}>
            <span className={`rte-kind ${c.kind}`} />
            <span>
              <b>{BOX_TEXT()[c.kind][0]}</b>
              <span className="muted small">{BOX_TEXT()[c.kind][1]}</span>
            </span>
          </button>
        ))}
      </div>
    );

  if (p.pop === "slash") {
    const list = SLASH().filter((s) => !q || s.label.toLowerCase().includes(q.toLowerCase()));
    return (
      <div ref={ref} className="rte-pop slash" style={style} onMouseDown={(e) => e.target !== ref.current?.querySelector("input") && e.preventDefault()}>
        <input
          className="input rte-slash-q"
          autoFocus
          placeholder={t("Block suchen …")}
          value={q}
          onChange={(e) => (setQ(e.target.value), setHi(0))}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") (e.preventDefault(), setHi((h) => Math.min(list.length - 1, h + 1)));
            else if (e.key === "ArrowUp") (e.preventDefault(), setHi((h) => Math.max(0, h - 1)));
            else if (e.key === "Enter" && list[hi]) (e.preventDefault(), p.onSlash(list[hi].cmd));
          }}
        />
        {list.map((s, i) => (
          <button key={s.cmd} type="button" className={i === hi ? "rte-slash-item active" : "rte-slash-item"} onMouseEnter={() => setHi(i)} onClick={() => p.onSlash(s.cmd)}>
            <span className="rte-slash-ic">{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>
    );
  }

  if (p.pop === "link") return <LinkPop refEl={ref} style={style} pages={p.pages} text={p.selectedText} onInsert={p.onLink} />;
  return <ImagePop refEl={ref} style={style} replacing={!!p.replaceFigure} onInsert={p.onImage} onClose={p.onClose} />;
}

function LinkPop({ refEl, style, pages, text, onInsert }: { refEl: React.RefObject<HTMLDivElement>; style: React.CSSProperties; pages: DocPage[]; text: string; onInsert: (html: string) => void }) {
  const [tab, setTab] = useState<"doc" | "url">("doc");
  const [q, setQ] = useState("");
  const [url, setUrl] = useState("https://");
  const qq = q.trim().toLowerCase();
  const hits: { page: DocPage; section?: string }[] = [];
  for (const pg of pages) {
    if (!qq || pg.title.toLowerCase().includes(qq)) hits.push({ page: pg });
    for (const o of outline(pg.body)) if (qq && o.text.toLowerCase().includes(qq)) hits.push({ page: pg, section: o.text });
  }
  const label = (h: { page: DocPage; section?: string }) => text || (h.section ? `${h.page.title} › ${h.section}` : h.page.title);
  return (
    <div ref={refEl} className="rte-pop wide" style={style}>
      <div className="rte-tabs">
        <button type="button" className={tab === "doc" ? "active" : ""} onClick={() => setTab("doc")}>
          <BookIcon size={12} /> {t("Doku-Seite")}
        </button>
        <button type="button" className={tab === "url" ? "active" : ""} onClick={() => setTab("url")}>
          🔗 {t("Adresse")}
        </button>
      </div>
      {tab === "doc" ? (
        <>
          <label className="rte-search">
            <SearchIcon size={12} />
            <input autoFocus placeholder={t("Seite oder Abschnitt suchen …")} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="rte-list">
            {hits.slice(0, 40).map((h) => (
              <button
                key={h.page.id + (h.section ?? "")}
                type="button"
                className="rte-list-item"
                onClick={() => onInsert(`<a href="#" class="doc-link" data-page="${escHtml(h.page.id)}"${h.section ? ` data-section="${escHtml(h.section)}"` : ""}>${escHtml(label(h))}</a>&#8203;`)}
              >
                <BookIcon size={12} />
                <span className="grow">{h.section ? `${h.page.title} › ${h.section}` : h.page.title}</span>
                <span className="muted small">{h.section ? t("Abschnitt") : t("Seite")}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="rte-url">
          <input className="input" autoFocus value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="button" className="btn small primary" disabled={!/^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(url)} onClick={() => onInsert(`<a href="${escHtml(url)}" class="ext-link" data-href="${escHtml(url)}">${escHtml(text || url)}</a>&#8203;`)}>
            {t("Einfügen")}
          </button>
        </div>
      )}
    </div>
  );
}

function ImagePop({ refEl, style, replacing, onInsert, onClose }: { refEl: React.RefObject<HTMLDivElement>; style: React.CSSProperties; replacing: boolean; onInsert: (src: string, caption: string) => void; onClose: () => void }) {
  const [src, setSrc] = useState<"upload" | "mc" | "url">("upload");
  const [caption, setCaption] = useState("");
  const [url, setUrl] = useState("https://");
  const [busy, setBusy] = useState(false);
  const [mcList, setMcList] = useState<string[] | null>(null);
  const [mq, setMq] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (src === "mc" && mcList === null)
      texLibApi
        .mcList("1.21.1")
        .then(setMcList)
        .catch((e) => (toast(String(e), "error"), setMcList([])));
  }, [src, mcList]);
  const up = async (dataUrl: string) => {
    setBusy(true);
    try {
      onInsert(await uploadDocImage(dataUrl), caption);
    } catch (e) {
      toast(String(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return toast(t("Nur PNG, JPG, GIF oder WebP."), "error");
    if (f.size > 4 * 1024 * 1024) return toast(t("Bild ist größer als 4 MB."), "error");
    up(await readFile(f));
  };
  const opt = (k: typeof src, icon: React.ReactNode, title: string, desc: string) => (
    <button type="button" className={src === k ? "rte-imgopt active" : "rte-imgopt"} onClick={() => setSrc(k)}>
      {icon}
      <span>
        <b>{title}</b>
        <span className="muted small">{desc}</span>
      </span>
    </button>
  );
  return (
    <div ref={refEl} className="rte-pop wide img" style={style}>
      <div className="rte-pop-title">{replacing ? t("Bild ersetzen") : t("Bild einfügen")}</div>
      {opt("upload", <UploadIcon size={15} />, t("Hochladen"), t("PNG, JPG, GIF oder WebP von deinem PC"))}
      {opt("mc", <span className="rte-mc">⛏</span>, t("Minecraft-Textur"), t("z. B. Diamanterz, Ofen, Truhe"))}
      {opt("url", <span className="rte-mc">↗</span>, t("Von einer Adresse"), "https://…")}
      {src === "upload" && (
        <div
          className="rte-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            pickFile(e.dataTransfer.files[0]);
          }}
          onClick={() => file.current?.click()}
        >
          <UploadIcon size={18} />
          <span>
            {busy ? t("Wird hochgeladen …") : t("Bild hierher ziehen oder")} {!busy && <span className="accent-text">{t("auswählen")}</span>}
          </span>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
        </div>
      )}
      {src === "mc" && (
        <div className="rte-mcpick">
          <label className="rte-search">
            <SearchIcon size={12} />
            <input autoFocus placeholder={t("z. B. diamond_ore")} value={mq} onChange={(e) => setMq(e.target.value)} />
          </label>
          <div className="rte-list">
            {mcList === null && <span className="muted small">{t("Lädt …")}</span>}
            {(mcList ?? [])
              .filter((x) => !mq || x.includes(mq.toLowerCase()))
              .slice(0, 60)
              .map((x) => (
                <button
                  key={x}
                  type="button"
                  className="rte-list-item"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const b64 = await texLibApi.mcTexture("1.21.1", x);
                      if (!b64) throw new Error(t("Textur nicht gefunden."));
                      const src = await uploadDocImage(await upscale(b64));
                      onInsert(src, caption);
                    } catch (e) {
                      toast(String(e), "error");
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <span className="mono small grow">{x}</span>
                </button>
              ))}
          </div>
        </div>
      )}
      {src === "url" && (
        <div className="rte-url">
          <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} />
        </div>
      )}
      <label className="field">
        <span className="field-label">{t("Bildunterschrift")}</span>
        <input className="input" value={caption} placeholder={t("Was zeigt das Bild?")} onChange={(e) => setCaption(e.target.value)} />
      </label>
      <div className="rte-pop-foot">
        <span className="grow" />
        <button type="button" className="btn ghost small" onClick={onClose}>
          {t("Abbrechen")}
        </button>
        {src === "url" && (
          <button type="button" className="btn primary small" disabled={!/^https:\/\/[^\s"'<>()]+$/.test(url)} onClick={() => onInsert(url, caption)}>
            <PlusIcon size={12} /> {t("Einfügen")}
          </button>
        )}
      </div>
    </div>
  );
}
