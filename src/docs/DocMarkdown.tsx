import { invoke } from "@tauri-apps/api/core";
import { useMemo } from "react";
import { mdToHtml } from "./format";

export { headingId, outline } from "./format";

/** Doku-Seite anzeigen. Das HTML kommt ausschließlich aus mdToHtml (maskiert, nur bekannte Tags). */
export default function DocMarkdown({ text, onLink, titleOf, skipTitle }: { text: string; onLink: (page: string, section?: string) => void; titleOf: (id: string) => string | undefined; skipTitle?: boolean }) {
  const html = useMemo(() => mdToHtml(text, { titleOf, skipTitle }), [text, titleOf, skipTitle]);
  return (
    <div
      className="doc-md"
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(e) => {
        const a = (e.target as HTMLElement).closest("a") as HTMLAnchorElement | null;
        if (!a) return;
        e.preventDefault();
        if (a.dataset.page) onLink(a.dataset.page, a.dataset.section);
        else if (a.dataset.href && /^https?:\/\//.test(a.dataset.href)) invoke("open_url", { url: a.dataset.href }).catch(() => {});
      }}
    />
  );
}
