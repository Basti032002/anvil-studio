// Kleiner gemeinsamer Zustand für den Fensterrahmen (Titel-, Seiten- und Statusleiste).
import { useSyncExternalStore } from "react";

export type ShellState = {
  /** Ungespeicherte Änderungen im offenen Projekt */
  dirty: boolean;
  /** Fehler + Warnungen der Konsole */
  problems: number;
  /** Ansicht im Projekt: "" = Inhalte, sonst Bereichs-ID (textures, mods, …) */
  view: string;
  consoleOpen: boolean;
  treeOpen: boolean;
};
let state: ShellState = { dirty: false, problems: 0, view: "", consoleOpen: false, treeOpen: true };
const ls = new Set<() => void>();
export function setShell(p: Partial<ShellState>) {
  let changed = false;
  for (const k of Object.keys(p) as (keyof ShellState)[]) if (state[k] !== p[k]) changed = true;
  if (!changed) return;
  state = { ...state, ...p };
  ls.forEach((l) => l());
}
export function useShell() {
  return useSyncExternalStore(
    (l) => (ls.add(l), () => ls.delete(l)),
    () => state,
  );
}
export const ws = (detail: string) => window.dispatchEvent(new CustomEvent("anvil:workspace", { detail }));
export const openArea = (id: string) => window.dispatchEvent(new CustomEvent("anvil:open-tab", { detail: id }));
