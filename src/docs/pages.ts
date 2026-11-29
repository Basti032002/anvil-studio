// Mitgelieferte Dokumentation. Admins können jede Seite im Entwicklerbereich ändern –
// die Änderung liegt dann auf dem Workshop-Server und gilt für alle. „Auf Original
// zurücksetzen“ holt diese Fassung zurück. Format: siehe format.ts.
import { INHALTE } from "./content/inhalte";
import { LOGIK } from "./content/logik";
import { MOD } from "./content/mod";
import { START } from "./content/start";
import { WELT } from "./content/welt";
import { WERKZEUGE } from "./content/werkzeuge";

export type DocPageDef = { id: string; title: string; category: string; order: number; links: string[]; body: string };

export const DOC_CATEGORIES = ["Los geht's", "Inhalte", "Logik", "Welt", "Mod", "Werkzeuge"];

export const DEFAULT_PAGES: DocPageDef[] = [...START, ...INHALTE, ...LOGIK, ...WELT, ...MOD, ...WERKZEUGE];
