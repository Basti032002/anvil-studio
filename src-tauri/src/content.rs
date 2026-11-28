//! Inhalte per Formular: Blöcke und Items werden in `.anvil/content.json`
//! beschrieben. Daraus erzeugt Anvil Studio Java-Code, Modelle, Loot-Tabellen,
//! Rezepte, Tags und Übersetzungen – jeweils im Format der Minecraft-Version
//! des Projekts.
//!
//! Kompatibilität: `schema_version` beschreibt das Format der Datei,
//! `generator_version` die Vorlagen, mit denen zuletzt erzeugt wurde. Ändert
//! sich eins davon in einer neuen Anvil-Studio-Version, wird beim Öffnen des
//! Projekts automatisch migriert (mit Sicherung) und neu erzeugt.

use crate::projects::Project;
use crate::util::{err, now};
use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::path::{Path, PathBuf};
use tauri::AppHandle;

pub const CONTENT_SCHEMA: u32 = 5;
/// Bei Änderungen an den Vorlagen hochzählen → Projekte werden neu erzeugt.
pub const GENERATOR_VERSION: u32 = 3;

const PLACEHOLDER_PNG: &str = "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAALklEQVR42mP8wfDjPwMewMHAgU+agYmBQjBqwGAwgJGBgQFvOvjB8GM0EIe/AQAVpgYNJPiOmAAAAABJRU5ErkJggg==";

// ---- Datenmodell -------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Recipe {
    pub enabled: bool,
    /// crafting | smelting | blasting | smoking | campfire | stonecutting | smithing
    /// (Steinsäge: Feld 1; Schmiedetisch: Feld 1 Vorlage, 2 Basis, 3 Zusatz)
    pub kind: String,
    pub shaped: bool,
    /// 9 Felder (3×3), leer = nichts. Einträge wie "minecraft:diamond" oder "#minecraft:planks"
    pub grid: Vec<String>,
    pub count: u32,
    /// Nur Ofen: Erfahrung und Dauer in Ticks
    pub experience: f32,
    pub cooking_time: u32,
}

impl Default for Recipe {
    fn default() -> Self {
        Self { enabled: false, kind: "crafting".into(), shaped: true, grid: vec![], count: 1, experience: 0.1, cooking_time: 200 }
    }
}

/// Zusätzlicher Kreativ-Tab (neben dem Haupt-Tab der Mod)
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CreativeTab {
    pub id: String,
    pub name: String,
    /// eigene Block-/Item-ID, leer = erster Eintrag im Tab
    pub icon: String,
}

pub fn tab_id_ok(id: &str) -> bool {
    !id.is_empty() && id != "anvil" && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct BlockDef {
    /// Kreativ-Tab: "" = Haupt-Tab, "none" = keiner, sonst ID eines zusätzlichen Tabs
    pub tab: String,
    pub id: String,
    pub name_de: String,
    pub name_en: String,
    /// stone | wood | metal | glass | grass | sand | wool | gravel
    pub material: String,
    pub hardness: f32,
    pub resistance: f32,
    pub light: u8,
    /// none | pickaxe | axe | shovel | hoe
    pub tool: String,
    /// wood | stone | iron | diamond
    pub tier: String,
    pub recipe: Recipe,
    /// Zusätzliche Formen aus demselben Material: stairs | slab | wall | fence
    pub shapes: Vec<String>,
    /// Erz mit Weltgenerierung
    pub ore: OreDef,
    /// normal | lamp (Redstone-Lampe) | storage (Lager-Truhe) | workbench (Werkbank) | machine (Maschine)
    pub kind: String,
    /// Lager-Truhe: Reihen à 9 Slots (1–6)
    pub rows: u32,
    /// Weitere Sprachen: fr | es | pl | nl | tr | ru → Name
    pub names: std::collections::BTreeMap<String, String>,
    /// Eigenes 3D-Modell aus Quadern (leer = voller Würfel)
    pub model: Vec<Cuboid>,
    /// Modell beim Platzieren zum Spieler drehen
    pub rotate: bool,
    /// Werkbank: Rezepte, die nur an diesem Block funktionieren (3×3)
    pub workbench_recipes: Vec<WorkbenchRecipe>,
    /// Maschine: Brennstoff und Rezepte
    pub machine: MachineDef,
    /// Texturen aus der Bibliothek je Seite (leer = eigene Block-Textur)
    pub faces: Faces,
    /// Strom: Akku, Generator, Kabel, elektrische Maschine
    pub energy: crate::energy::EnergyDef,
    /// Akku/Generator/Kabel: eigene Oberfläche
    pub gui: String,
    /// Fähigkeiten (Energiespeicher, Inventar, Tick-Logik …) – statt fester Vorlagen
    pub abilities: Vec<crate::abilities::Ability>,
}

/// Block-Seiten mit Texturen aus der Bibliothek
#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct Faces {
    /// "" (eigene Textur) | all | pillar | each
    pub mode: String,
    pub all: String,
    pub top: String,
    pub bottom: String,
    pub side: String,
    pub north: String,
    pub south: String,
    pub east: String,
    pub west: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct WorkbenchRecipe {
    pub shaped: bool,
    /// 9 Felder (3×3), Einträge wie "minecraft:diamond" oder "#minecraft:planks"
    pub grid: Vec<String>,
    pub result: String,
    pub count: u32,
}

impl Default for WorkbenchRecipe {
    fn default() -> Self {
        Self { shaped: true, grid: vec![String::new(); 9], result: String::new(), count: 1 }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct MachineDef {
    /// braucht Brennstoff wie ein Ofen (sonst läuft sie von selbst)
    pub fuel: bool,
    pub recipes: Vec<MachineRecipe>,
    /// eigene Oberfläche aus dem GUI-Editor (leer = Ofen-Oberfläche)
    pub gui: String,
    /// läuft mit Strom (FE) statt Brennstoff
    pub electric: bool,
}

impl Default for MachineDef {
    fn default() -> Self {
        Self { fuel: true, recipes: vec![], gui: String::new(), electric: false }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct MachineRecipe {
    /// Item-ID oder Tag (#…)
    pub input: String,
    pub input_count: u32,
    pub output: String,
    pub output_count: u32,
    /// Dauer in Ticks (20 = 1 Sekunde)
    pub time: u32,
}

impl Default for MachineRecipe {
    fn default() -> Self {
        Self { input: String::new(), input_count: 1, output: String::new(), output_count: 1, time: 200 }
    }
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct Cuboid {
    pub from: [f32; 3],
    pub to: [f32; 3],
    /// leer = Textur des Blocks, sonst Block-ID (eigene oder Vanilla)
    pub tex: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct OreDef {
    pub enabled: bool,
    /// Was das Erz fallen lässt (leer = sich selbst), z. B. "testmod:ruby"
    pub drop: String,
    pub drop_min: u32,
    pub drop_max: u32,
    pub xp_min: u32,
    pub xp_max: u32,
    /// Zusätzlich eine Tiefenschiefer-Variante (deepslate_<id>)
    pub deepslate: bool,
    /// overworld | nether | end
    pub dimension: String,
    /// Blöcke pro Ader
    pub vein_size: u32,
    /// Adern pro Chunk
    pub veins_per_chunk: u32,
    pub min_y: i32,
    pub max_y: i32,
}

impl Default for OreDef {
    fn default() -> Self {
        Self {
            enabled: false,
            drop: String::new(),
            drop_min: 1,
            drop_max: 1,
            xp_min: 0,
            xp_max: 0,
            deepslate: true,
            dimension: "overworld".into(),
            vein_size: 8,
            veins_per_chunk: 6,
            min_y: -64,
            max_y: 32,
        }
    }
}

impl Default for BlockDef {
    fn default() -> Self {
        Self {
            tab: String::new(),
            id: String::new(),
            name_de: String::new(),
            name_en: String::new(),
            material: "stone".into(),
            hardness: 1.5,
            resistance: 6.0,
            light: 0,
            tool: "pickaxe".into(),
            tier: "wood".into(),
            recipe: Recipe::default(),
            shapes: vec![],
            ore: OreDef::default(),
            kind: "normal".into(),
            rows: 3,
            names: Default::default(),
            model: vec![],
            rotate: false,
            workbench_recipes: vec![],
            machine: MachineDef::default(),
            faces: Faces::default(),
            energy: Default::default(),
            gui: String::new(),
            abilities: vec![],
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct ItemDef {
    /// Kreativ-Tab: "" = Haupt-Tab, "none" = keiner, sonst ID eines zusätzlichen Tabs
    pub tab: String,
    pub id: String,
    pub name_de: String,
    pub name_en: String,
    /// Weitere Sprachen: fr | es | pl | nl | tr | ru → Name
    pub names: std::collections::BTreeMap<String, String>,
    pub stack_size: u32,
    /// common | uncommon | rare | epic
    pub rarity: String,
    pub food: bool,
    pub nutrition: u32,
    pub saturation: f32,
    pub recipe: Recipe,
    /// basic | tool | armor
    pub kind: String,
    /// sword | pickaxe | axe | shovel | hoe
    pub tool_type: String,
    /// Abbaustufe: wood | stone | iron | diamond | netherite
    pub tool_tier: String,
    /// Werkzeug: Haltbarkeit in Benutzungen; Rüstung: Haltbarkeits-Faktor (Eisen 15, Diamant 33)
    pub durability: u32,
    /// Angezeigter Angriffsschaden (wie im Tooltip)
    pub attack_damage: f32,
    /// Angezeigte Angriffsgeschwindigkeit (wie im Tooltip)
    pub attack_speed: f32,
    pub mining_speed: f32,
    pub enchantability: u32,
    /// Reparatur-Item am Amboss (Item-ID oder #Tag), optional
    pub repair_item: String,
    /// helmet | chestplate | leggings | boots
    pub armor_slot: String,
    /// Rüstungsmaterial – Teile mit gleichem Material bilden ein Set
    pub armor_material: String,
    pub defense: u32,
    pub toughness: f32,
    pub knockback_resistance: f32,
    /// Textur aus der Bibliothek (leer = eigene Item-Textur)
    pub texture: String,
}

impl Default for ItemDef {
    fn default() -> Self {
        Self {
            tab: String::new(),
            id: String::new(),
            name_de: String::new(),
            name_en: String::new(),
            names: Default::default(),
            stack_size: 64,
            rarity: "common".into(),
            food: false,
            nutrition: 4,
            saturation: 0.3,
            recipe: Recipe::default(),
            kind: "basic".into(),
            tool_type: "sword".into(),
            tool_tier: "iron".into(),
            durability: 250,
            attack_damage: 6.0,
            attack_speed: 1.6,
            mining_speed: 6.0,
            enchantability: 14,
            repair_item: String::new(),
            armor_slot: "helmet".into(),
            armor_material: String::new(),
            defense: 2,
            toughness: 0.0,
            knockback_resistance: 0.0,
            texture: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct MobDef {
    pub id: String,
    pub name_de: String,
    pub name_en: String,
    /// Weitere Sprachen: fr | es | pl | nl | tr | ru → Name
    pub names: std::collections::BTreeMap<String, String>,
    /// Körper & Verhalten wie: cow | pig | chicken | zombie | spider | creeper
    pub model: String,
    pub health: f32,
    pub speed: f32,
    pub attack_damage: f32,
    /// Farben des Spawn-Eis (#rrggbb)
    pub egg_primary: String,
    pub egg_secondary: String,
    pub spawn: bool,
    /// overworld | forest | plains | desert | jungle | taiga | savanna | snowy | mountain | beach | nether | end
    pub biomes: String,
    pub weight: u32,
    pub group_min: u32,
    pub group_max: u32,
    /// Beute (leer = keine)
    pub drop: String,
    pub drop_min: u32,
    pub drop_max: u32,
}

impl Default for MobDef {
    fn default() -> Self {
        Self {
            id: String::new(),
            name_de: String::new(),
            name_en: String::new(),
            names: Default::default(),
            model: "cow".into(),
            health: 10.0,
            speed: 0.2,
            attack_damage: 3.0,
            egg_primary: "#9c6b3c".into(),
            egg_secondary: "#e0c9a6".into(),
            spawn: true,
            biomes: "plains".into(),
            weight: 8,
            group_min: 2,
            group_max: 4,
            drop: String::new(),
            drop_min: 0,
            drop_max: 2,
        }
    }
}

pub fn is_hostile(model: &str) -> bool {
    matches!(model, "zombie" | "spider" | "creeper")
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase", default)]
pub struct Content {
    pub schema_version: u32,
    pub generator_version: u32,
    pub blocks: Vec<BlockDef>,
    pub items: Vec<ItemDef>,
    pub mobs: Vec<MobDef>,
    /// Zuletzt erzeugte IDs – zum Aufräumen gelöschter Einträge
    pub generated_blocks: Vec<String>,
    pub generated_items: Vec<String>,
    pub generated_mobs: Vec<String>,
    /// Symbol des Kreativ-Tabs (eigene ID, leer = erstes Element)
    pub tab_icon: String,
    /// Name des Kreativ-Tabs (leer = Projektname)
    pub tab_name: String,
    /// Zusätzliche Kreativ-Tabs
    pub tabs: Vec<CreativeTab>,
    /// Zusätzliche Sprachen (Minecraft-Codes wie de_de, fr_fr, ja_jp) – en_us ist immer dabei
    pub languages: Vec<String>,
    /// Variablen (Variablen-Tab)
    pub variables: Vec<crate::blueprint::VarDef>,
    /// Eigene Oberflächen (GUI-Editor)
    pub guis: Vec<crate::gui::GuiDef>,
    /// Eigene Strukturen (im Spiel gebaut)
    pub structures: Vec<crate::structures::StructDef>,
    /// Zuletzt erzeugte Strukturen – zum Aufräumen
    pub generated_structures: Vec<String>,
    /// Tags (Tags-Tab): eigene Tags und Ergänzungen zu Minecraft-Tags
    pub tags: Vec<TagDef>,
    /// Zuletzt geschriebene Tag-Werte je Datei – zum Aufräumen
    pub generated_tags: std::collections::BTreeMap<String, Vec<String>>,
    /// Übersetzungen aus dem Localization-Tab: Sprachcode → Sprachschlüssel → Text (überschreibt Erzeugtes)
    pub translations: std::collections::BTreeMap<String, std::collections::BTreeMap<String, String>>,
    /// Daten aus Plugin-Editoren: Plugin-ID → { Editor-ID: [Einträge] }
    pub plugin_data: std::collections::BTreeMap<String, Value>,
    /// Brau-Rezepte: Trank + Zutat → Trank
    pub brewing: Vec<BrewDef>,
    /// Ereignisse ohne Code: Auslöser → Aktionen
    pub events: Vec<EventDef>,
    pub blueprints: Vec<crate::blueprint::Blueprint>,
    pub dimensions: Vec<crate::dimension::DimDef>,
    pub generated_dims: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BrewDef {
    /// Vanilla-Trank, z. B. "awkward"
    pub input: String,
    /// Zutat (Item-ID)
    pub ingredient: String,
    /// Ergebnis-Trank, z. B. "swiftness"
    pub output: String,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct EventDef {
    /// right_click_block | right_click_item | break_block | place_block | use_item | entity_hurt | entity_killed
    pub trigger: String,
    /// Eigene ID (Block, Item oder Kreatur)
    pub target: String,
    /// Eigentliche Handlung verhindern (z. B. Abbauen)
    pub cancel: bool,
    pub actions: Vec<ActionDef>,
}

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ActionDef {
    /// effect | give_item | message | sound | explode | fire | xp | heal | launch
    pub kind: String,
    /// Effekt-, Item- oder Sound-ID bzw. Nachrichtentext
    pub value: String,
    /// Stufe, Anzahl, Stärke …
    pub amount: f32,
    /// Sekunden
    pub duration: u32,
    /// player | target
    pub to: String,
}

impl Default for Content {
    fn default() -> Self {
        Self {
            schema_version: CONTENT_SCHEMA,
            generator_version: 0,
            blocks: vec![],
            items: vec![],
            mobs: vec![],
            generated_blocks: vec![],
            generated_items: vec![],
            generated_mobs: vec![],
            tab_icon: String::new(),
            tab_name: String::new(),
            tabs: vec![],
            languages: vec![],
            structures: vec![],
            generated_structures: vec![],
            variables: vec![],
            guis: vec![],
            tags: vec![],
            generated_tags: Default::default(),
            translations: Default::default(),
            plugin_data: Default::default(),
            brewing: vec![],
            events: vec![],
            blueprints: vec![],
            dimensions: vec![],
            generated_dims: vec![],
        }
    }
}

// ---- Hilfen ------------------------------------------------------------------

fn root(p: &Project) -> PathBuf {
    PathBuf::from(&p.path)
}
fn anvil_dir(p: &Project) -> PathBuf {
    root(p).join(".anvil")
}
fn content_file(p: &Project) -> PathBuf {
    anvil_dir(p).join("content.json")
}

/// Tag aus dem Tags-Tab
#[derive(Serialize, Deserialize, Clone, Default, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct TagDef {
    /// block | item | entity_type | worldgen/biome | fluid
    pub registry: String,
    /// volle ID, z. B. minecraft:mineable/pickaxe oder meinemod:edelsteine
    pub id: String,
    pub values: Vec<String>,
    pub desc: String,
}

pub const TAG_REGISTRIES: &[&str] = &["block", "item", "entity_type", "worldgen/biome", "fluid"];

fn valid_tag_id(s: &str) -> bool {
    let Some((ns, path)) = s.split_once(':') else { return false };
    !ns.is_empty()
        && !path.is_empty()
        && s.len() < 160
        && ns.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || "_.-".contains(c))
        && path.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || "_./-".contains(c))
        && !path.contains("..")
        && !path.starts_with('/')
        && !path.ends_with('/')
}

/// Tag-Dateien aus dem Tags-Tab: relativer Pfad (data/…) → Werte
fn user_tag_files(c: &Content, modid: &str) -> std::collections::BTreeMap<String, Vec<String>> {
    let mut out: std::collections::BTreeMap<String, Vec<String>> = Default::default();
    for t in &c.tags {
        if !TAG_REGISTRIES.contains(&t.registry.as_str()) || !valid_tag_id(&t.id) {
            continue;
        }
        let (ns, path) = t.id.split_once(':').unwrap();
        let rel = format!("data/{ns}/tags/{}/{path}.json", t.registry);
        let list = out.entry(rel).or_default();
        for v in &t.values {
            let v = v.trim();
            let full = if v.contains(':') { v.to_string() } else if let Some(rest) = v.strip_prefix('#') { format!("#{modid}:{rest}") } else { format!("{modid}:{v}") };
            if valid_tag_id(full.trim_start_matches('#')) && !list.contains(&full) {
                list.push(full);
            }
        }
    }
    out
}

pub fn valid_id(id: &str) -> bool {
    let mut c = id.chars();
    matches!(c.next(), Some('a'..='z')) && id.len() <= 64 && c.all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '_')
}

fn valid_ref(r: &str) -> bool {
    let r = r.strip_prefix('#').unwrap_or(r);
    let Some((ns, path)) = r.split_once(':') else { return false };
    !ns.is_empty()
        && !path.is_empty()
        && ns.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '-' | '.'))
        && path.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '_' | '-' | '.' | '/'))
}

/// Plugins, die im Projekt benutzt werden (Editor-Einträge, Blueprint-Knoten, Fähigkeiten)
pub fn used_plugins(c: &Content) -> std::collections::HashSet<String> {
    let mut out = std::collections::HashSet::new();
    for (pid, d) in &c.plugin_data {
        if d.as_object().map(|o| o.values().any(|v| v.as_array().map(|a| !a.is_empty()).unwrap_or(false))).unwrap_or(false) {
            out.insert(pid.clone());
        }
    }
    for n in c.blueprints.iter().filter(|b| b.enabled).flat_map(|b| b.nodes.iter()) {
        if let Some((pid, _)) = n.kind.split_once(':') {
            out.insert(pid.to_string());
        }
    }
    for a in c.blocks.iter().flat_map(|b| b.abilities.iter()) {
        if let Some((pid, _)) = a.kind.split_once(':') {
            out.insert(pid.to_string());
        }
    }
    out
}

/// Minecraft-Version >= a.b.c ?
pub fn mc_at_least(version: &str, min: (u32, u32, u32)) -> bool {
    let mut parts = version.split(['.', '-']).map(|p| p.parse::<u32>().unwrap_or(0));
    let v = (parts.next().unwrap_or(0), parts.next().unwrap_or(0), parts.next().unwrap_or(0));
    v >= min
}

fn write_json(path: &Path, v: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(err)?;
    }
    std::fs::write(path, serde_json::to_string_pretty(v).map_err(err)? + "\n").map_err(err)
}

fn read_json(path: &Path) -> Option<Value> {
    serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()
}

fn backup(p: &Project, file: &Path, label: &str) {
    let dir = anvil_dir(p).join("backups");
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::copy(file, dir.join(format!("{label}-{}.json", now())));
}

// ---- Laden & Migration -------------------------------------------------------

/// Bringt eine ältere content.json auf das aktuelle Format.
fn migrate_value(mut v: Value) -> Value {
    let version = v["schemaVersion"].as_u64().unwrap_or(0);
    if version < 1 {
        // Vor Version 1 gab es keine Versionsnummer – Felder bleiben, Standardwerte ergänzt serde.
        v["schemaVersion"] = json!(1);
    }
    if version < 2 {
        // Version 2: Formen, Erze, Werkzeuge & Rüstung – neue Felder bekommen Standardwerte
        v["schemaVersion"] = json!(2);
    }
    if version < 3 {
        // Version 3: Kreaturen
        v["schemaVersion"] = json!(3);
    }
    // Künftige Migrationen hier anhängen: if version < 4 { … }
    v
}

pub fn load(p: &Project) -> Result<(Content, bool), String> {
    let file = content_file(p);
    if !file.exists() {
        return Ok((Content::default(), false));
    }
    let text = std::fs::read_to_string(&file).map_err(err)?;
    let raw: Value = serde_json::from_str(&text).map_err(|e| format!(".anvil/content.json ist beschädigt: {e}"))?;
    let old = raw["schemaVersion"].as_u64().unwrap_or(0) as u32;
    if old > CONTENT_SCHEMA {
        return Err("Dieses Projekt wurde mit einer neueren Anvil-Studio-Version bearbeitet. Bitte Anvil Studio aktualisieren.".into());
    }
    let migrated = old < CONTENT_SCHEMA;
    if migrated {
        backup(p, &file, &format!("content-v{old}"));
    }
    let mut c: Content = serde_json::from_value(migrate_value(raw)).map_err(err)?;
    // Ab Version 4 ist Deutsch eine normale Zusatzsprache: alte Projekte mit deutschen Namen behalten sie
    if old < 4 && !c.languages.iter().any(|l| l == "de_de") && german_names(&c) {
        c.languages.insert(0, "de_de".into());
    }
    // Ab Version 5 ist Englisch die einzige Grundsprache: eingetragene deutsche Namen werden zu normalen
    // Übersetzungen, abgeleitete Texte („-Treppe“, „-Spawn-Ei“) werden nicht mehr automatisch übersetzt
    if old < 5 && german_names(&c) {
        let entries = lang_entries(p, &c);
        let de = c.translations.entry("de_de".into()).or_default();
        for e in entries.iter().filter(|e| e.de_set && e.shape.is_empty() && !e.de.trim().is_empty()) {
            de.entry(e.key.clone()).or_insert_with(|| e.de.trim().to_string());
        }
        if !c.languages.iter().any(|l| l == "de_de") {
            c.languages.insert(0, "de_de".into());
        }
        c.blocks.iter_mut().for_each(|b| b.name_de.clear());
        c.items.iter_mut().for_each(|i| i.name_de.clear());
        c.mobs.iter_mut().for_each(|m| m.name_de.clear());
        c.dimensions.iter_mut().for_each(|d| d.name_de.clear());
    }
    Ok((c, migrated))
}

/// Mods, die aktive Plugins mitliefern, als Abhängigkeit in neoforge.mods.toml eintragen
fn plugin_mod_deps(p: &Project, modid: &str) {
    let Some(file) = crate::modsettings::toml_file(p) else { return };
    let Ok(text) = std::fs::read_to_string(&file) else { return };
    const START: &str = "# >>> anvil-plugins (generated by Anvil Studio)";
    const END: &str = "# <<< anvil-plugins";
    let mut base = text.clone();
    if let (Some(a), Some(b)) = (text.find(START), text.find(END)) {
        if b > a {
            base = format!("{}{}", &text[..a], text[b + END.len()..].trim_start_matches(['\r', '\n']));
        }
    }
    let mut block = String::new();
    for (_, _, m) in crate::plugins::bundled_mods() {
        let Some(id) = m["id"].as_str().filter(|s| s.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')) else { continue };
        if m["required"].as_bool() == Some(false) {
            continue;
        }
        let range = m["versionRange"].as_str().filter(|s| s.chars().all(|c| c.is_ascii_alphanumeric() || "[](),.-".contains(c))).unwrap_or("[0,)");
        block.push_str(&format!("[[dependencies.{modid}]]\nmodId=\"{id}\"\ntype=\"required\"\nversionRange=\"{range}\"\nordering=\"NONE\"\nside=\"BOTH\"\n"));
    }
    let next = if block.is_empty() { base.clone() } else { format!("{}\n{START}\n{block}{END}\n", base.trim_end()) };
    if next != text {
        let _ = std::fs::write(&file, next);
    }
}

/// Gibt es irgendwo deutsche Namen?
fn german_names(c: &Content) -> bool {
    c.blocks.iter().any(|b| !b.name_de.trim().is_empty())
        || c.items.iter().any(|i| !i.name_de.trim().is_empty())
        || c.mobs.iter().any(|m| !m.name_de.trim().is_empty())
        || c.dimensions.iter().any(|d| !d.name_de.trim().is_empty())
}

pub fn save_file(p: &Project, c: &Content) -> Result<(), String> {
    let mut c = c.clone();
    c.schema_version = CONTENT_SCHEMA;
    write_json(&content_file(p), &serde_json::to_value(&c).map_err(err)?)
}

// ---- Prüfen ------------------------------------------------------------------

fn validate(c: &Content) -> Result<(), String> {
    let mut seen = std::collections::HashSet::new();
    for id in c.blocks.iter().map(|b| &b.id).chain(c.items.iter().map(|i| &i.id)) {
        if !valid_id(id) {
            return Err(format!("„{id}“ ist keine gültige ID (Kleinbuchstaben, Ziffern, _; mit Buchstaben beginnen)."));
        }
        if !seen.insert(id.clone()) {
            return Err(format!("Die ID „{id}“ ist doppelt vergeben."));
        }
    }
    for (id, r) in c.blocks.iter().map(|b| (&b.id, &b.recipe)).chain(c.items.iter().map(|i| (&i.id, &i.recipe))) {
        if r.enabled {
            let used: Vec<&String> = r.grid.iter().filter(|g| !g.trim().is_empty()).collect();
            if used.is_empty() {
                return Err(format!("Das Rezept für „{id}“ ist leer."));
            }
            if let Some(bad) = used.iter().find(|g| !valid_ref(g.trim())) {
                return Err(format!("Im Rezept für „{id}“ ist „{bad}“ keine gültige Item-ID (Beispiel: minecraft:diamond)."));
            }
        }
    }
    Ok(())
}

// ---- Java --------------------------------------------------------------------

fn java_float(f: f32) -> String {
    let s = format!("{f}");
    if s.contains('.') { format!("{s}f") } else { format!("{s}.0f") }
}

fn sound_and_color(material: &str) -> (&'static str, &'static str) {
    match material {
        "wood" => ("WOOD", "WOOD"),
        "metal" => ("METAL", "METAL"),
        "glass" => ("GLASS", "NONE"),
        "grass" => ("GRASS", "GRASS"),
        "sand" => ("SAND", "SAND"),
        "wool" => ("WOOL", "WOOL"),
        "gravel" => ("GRAVEL", "STONE"),
        _ => ("STONE", "STONE"),
    }
}

/// Eine registrierte Block-Variante (Grundblock, Tiefenschiefer-Erz oder Form).
#[derive(Clone)]
pub struct Variant<'a> {
    pub id: String,
    /// block | deepslate | stairs | slab | wall | fence
    pub shape: &'static str,
    pub base: &'a BlockDef,
}

pub const SHAPES: [&str; 6] = ["stairs", "slab", "wall", "fence", "button", "pressure_plate"];

pub fn variants(b: &BlockDef) -> Vec<Variant<'_>> {
    let mut v = vec![Variant { id: b.id.clone(), shape: "block", base: b }];
    if b.ore.enabled && b.ore.deepslate && b.ore.dimension == "overworld" {
        v.push(Variant { id: format!("deepslate_{}", b.id), shape: "deepslate", base: b });
    }
    for s in SHAPES {
        if b.shapes.iter().any(|x| x == s) {
            v.push(Variant { id: format!("{}_{s}", b.id), shape: s, base: b });
        }
    }
    v
}

fn all_variants(c: &Content) -> Vec<Variant<'_>> {
    c.blocks.iter().flat_map(variants).collect()
}

/// Versionen der Minecraft-API, die der Generator unterscheidet.
struct Api {
    /// ab 1.21.2: ToolMaterial, ArmorMaterial als Record mit Equipment-Asset
    materials_v2: bool,
    /// ab 1.21.5: Werkzeuge/Rüstung über Item.Properties#sword/#pickaxe/#humanoidArmor
    props_tools: bool,
    /// ab 1.21.9: Properties nur noch als Supplier (werden erst beim Registrieren gebaut)
    lazy_props: bool,
    /// ab 1.21.6: Block-Entities speichern über ValueInput/ValueOutput
    value_io: bool,
}

fn api(p: &Project) -> Api {
    Api {
        materials_v2: mc_at_least(&p.mc_version, (1, 21, 2)),
        props_tools: mc_at_least(&p.mc_version, (1, 21, 5)),
        lazy_props: mc_at_least(&p.mc_version, (1, 21, 9)),
        value_io: mc_at_least(&p.mc_version, (1, 21, 6)),
    }
}

fn incorrect_tag(tier: &str) -> &'static str {
    match tier {
        "wood" => "INCORRECT_FOR_WOODEN_TOOL",
        "stone" => "INCORRECT_FOR_STONE_TOOL",
        "gold" => "INCORRECT_FOR_GOLD_TOOL",
        "diamond" => "INCORRECT_FOR_DIAMOND_TOOL",
        "netherite" => "INCORRECT_FOR_NETHERITE_TOOL",
        _ => "INCORRECT_FOR_IRON_TOOL",
    }
}

fn armor_type(slot: &str, api: &Api) -> String {
    let t = match slot {
        "chestplate" => "CHESTPLATE",
        "leggings" => "LEGGINGS",
        "boots" => "BOOTS",
        _ => "HELMET",
    };
    if api.materials_v2 { format!("ArmorType.{t}") } else { format!("ArmorItem.Type.{t}") }
}

fn block_props(b: &BlockDef, deepslate: bool) -> String {
    let (sound, color) = sound_and_color(&b.material);
    let (sound, color, hardness) = if deepslate { ("DEEPSLATE", "DEEPSLATE", b.hardness + 1.5) } else { (sound, color, b.hardness) };
    let mut props = format!(
        "BlockBehaviour.Properties.of().mapColor(MapColor.{color}).strength({}, {}).sound(SoundType.{sound})",
        java_float(hardness.max(0.0)),
        java_float(b.resistance.max(0.0))
    );
    if let Some(l) = crate::abilities::light_when_active(b) {
        props.push_str(&format!(".lightLevel(state -> state.hasProperty(net.minecraft.world.level.block.state.properties.BlockStateProperties.LIT) && state.getValue(net.minecraft.world.level.block.state.properties.BlockStateProperties.LIT) ? {l} : 0)"));
    } else if let Some(l) = crate::abilities::light_always(b).filter(|l| *l > 0) {
        props.push_str(&format!(".lightLevel(state -> {l})"));
    } else if b.kind == "lamp" {
        let lit = if b.light == 0 { 15 } else { b.light.min(15) };
        props.push_str(&format!(".lightLevel(state -> state.getValue(RedstoneLampBlock.LIT) ? {lit} : 0)"));
    } else if b.light > 0 {
        props.push_str(&format!(".lightLevel(state -> {})", b.light.min(15)));
    }
    if b.tool != "none" {
        props.push_str(".requiresCorrectToolForDrops()");
    }
    if b.material == "glass" || has_cuboids(b) || crate::abilities::has(b, "connect") {
        props.push_str(".noOcclusion()");
    }
    props
}

/// Rüstungsmaterialien: Material-ID → Teile
fn armor_sets(c: &Content) -> std::collections::BTreeMap<String, Vec<&ItemDef>> {
    let mut m: std::collections::BTreeMap<String, Vec<&ItemDef>> = Default::default();
    for i in c.items.iter().filter(|i| i.kind == "armor") {
        m.entry(i.armor_material.clone()).or_default().push(i);
    }
    m
}


// ---- Kreaturen -----------------------------------------------------------------

pub fn camel(id: &str) -> String {
    id.split('_').filter(|p| !p.is_empty()).map(|p| {
        let mut c = p.chars();
        match c.next() {
            Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
            None => String::new(),
        }
    }).collect()
}

/// (Basisklasse, Kategorie, Breite, Höhe, Basis-Renderer, Spawn-Regel)
fn mob_base(model: &str) -> (&'static str, &'static str, f32, f32, &'static str, &'static str) {
    match model {
        "pig" => ("Pig", "CREATURE", 0.9, 0.9, "PigRenderer", "Animal::checkAnimalSpawnRules"),
        "chicken" => ("Chicken", "CREATURE", 0.4, 0.7, "ChickenRenderer", "Animal::checkAnimalSpawnRules"),
        "zombie" => ("Zombie", "MONSTER", 0.6, 1.95, "ZombieRenderer", "Monster::checkMonsterSpawnRules"),
        "spider" => ("Spider", "MONSTER", 1.4, 0.9, "SpiderRenderer", "Monster::checkMonsterSpawnRules"),
        "creeper" => ("Creeper", "MONSTER", 0.6, 1.7, "CreeperRenderer", "Monster::checkMonsterSpawnRules"),
        _ => ("Cow", "CREATURE", 0.9, 1.4, "CowRenderer", "Animal::checkAnimalSpawnRules"),
    }
}

/// Parametertyp von getTextureLocation im Renderer – hängt von der Version ab.
fn render_param(model: &str, class: &str, api: &Api) -> String {
    if !api.materials_v2 {
        return match model {
            "spider" => class.to_string(),
            _ => mob_base(model).0.to_string(),
        };
    }
    match model {
        "pig" => "PigRenderState",
        "chicken" => "ChickenRenderState",
        "zombie" => "ZombieRenderState",
        "creeper" => "CreeperRenderState",
        "cow" if api.props_tools => "CowRenderState",
        _ => "LivingEntityRenderState",
    }
    .to_string()
}

fn parse_color(hex: &str) -> u32 {
    u32::from_str_radix(hex.trim().trim_start_matches('#'), 16).unwrap_or(0x888888) & 0xffffff
}

fn biome_target(biomes: &str) -> Value {
    match biomes {
        "forest" => json!("#minecraft:is_forest"),
        "jungle" => json!("#minecraft:is_jungle"),
        "taiga" => json!("#minecraft:is_taiga"),
        "savanna" => json!("#minecraft:is_savanna"),
        "mountain" => json!("#minecraft:is_mountain"),
        "beach" => json!("#minecraft:is_beach"),
        "nether" => json!("#minecraft:is_nether"),
        "end" => json!("#minecraft:is_end"),
        "plains" => json!(["minecraft:plains", "minecraft:sunflower_plains", "minecraft:meadow"]),
        "desert" => json!(["minecraft:desert", "minecraft:badlands"]),
        "snowy" => json!(["minecraft:snowy_plains", "minecraft:snowy_taiga", "minecraft:ice_spikes", "minecraft:snowy_slopes"]),
        _ => json!("#minecraft:is_overworld"),
    }
}

/// 16×16-Spawn-Ei aus zwei Farben (ab 1.21.5 hat jedes Ei eine eigene Textur).
fn egg_png(primary: u32, secondary: u32) -> Vec<u8> {
    let rgb = |c: u32| [(c >> 16) as u8, (c >> 8) as u8, c as u8];
    let (p, sc) = (rgb(primary), rgb(secondary));
    let inside = |x: f32, y: f32| {
        let ry = if y < 9.0 { 6.8 } else { 5.6 };
        let rx = 4.6 + (y - 3.0).clamp(0.0, 6.0) * 0.12;
        ((x - 7.5) / rx).powi(2) + ((y - 9.0) / ry).powi(2) <= 1.0
    };
    png_rgba(16, 16, |x, y| {
        let (fx, fy) = (x as f32, y as f32);
        if !inside(fx, fy) {
            return [0, 0, 0, 0];
        }
        let edge = !inside(fx - 1.0, fy) || !inside(fx + 1.0, fy) || !inside(fx, fy - 1.0) || !inside(fx, fy + 1.0);
        let spot = matches!((x, y), (6, 5) | (9, 7) | (5, 9) | (6, 9) | (10, 11) | (7, 13) | (8, 13) | (9, 4) | (4, 11));
        let base = if spot { sc } else { p };
        let shade = |v: u8, f: f32| (v as f32 * f).min(255.0) as u8;
        let f = if edge { 0.62 } else if x >= 9 && y >= 10 { 0.85 } else if x <= 5 && y <= 7 { 1.15 } else { 1.0 };
        [shade(base[0], f), shade(base[1], f), shade(base[2], f), 255]
    })
}

fn mob_placeholder(model: &str, color: u32) -> Vec<u8> {
    let h = if model == "zombie" { 64 } else { 32 };
    let [r, g, b] = [(color >> 16) as u8, (color >> 8) as u8, color as u8];
    png_rgba(64, h, |x, y| {
        let d = if (x / 2 + y / 2) % 3 == 0 { 20 } else { 0 };
        [r.saturating_sub(d), g.saturating_sub(d), b.saturating_sub(d), 255]
    })
}

fn generate_client_java(p: &Project, c: &Content) -> String {
    let api = api(p);
    let mut regs = String::new();
    let mut classes = String::new();
    for m in &c.mobs {
        let class = format!("{}Entity", camel(&m.id));
        let rclass = format!("{}EntityRenderer", camel(&m.id));
        let (_, _, _, _, base_renderer, _) = mob_base(&m.model);
        let parent = if m.model == "spider" { format!("SpiderRenderer<AnvilContent.{class}>") } else { base_renderer.to_string() };
        let param = render_param(&m.model, &format!("AnvilContent.{class}"), &api);
        regs.push_str(&format!("        event.registerEntityRenderer(AnvilContent.{}.get(), {rclass}::new);\n", m.id.to_uppercase()));
        classes.push_str(&format!(
            "    public static class {rclass} extends {parent} {{\n        private static final ResourceLocation TEXTURE = ResourceLocation.fromNamespaceAndPath(AnvilContent.MODID, \"textures/entity/{id}.png\");\n\n        public {rclass}(EntityRendererProvider.Context context) {{\n            super(context);\n        }}\n\n        @Override\n        public ResourceLocation getTextureLocation({param} state) {{\n            return TEXTURE;\n        }}\n    }}\n\n",
            id = m.id
        ));
    }
    let state_import = if api.materials_v2 { "import net.minecraft.client.renderer.entity.state.*;\n" } else { "" };
    let (gui_regs, gui_classes) = crate::gui::client_java(&c.guis, api.materials_v2);
    classes.push_str(&gui_classes);
    let regs_call = if c.mobs.is_empty() { String::new() } else { "        modEventBus.addListener(AnvilClient::registerRenderers);\n".to_string() };
    let plugin_calls: String = crate::plugins::plugin_inits(&used_plugins(c), &p.package, "client").iter().map(|f| format!("        {f}(modEventBus);\n")).collect();
    format!(
        r#"// =============================================================================
// AUTOMATISCH ERZEUGT von Anvil Studio – nur auf dem Client geladen.
// =============================================================================
package {pkg}.anvil;

import net.minecraft.client.renderer.entity.*;
{state_import}import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.animal.*;
import net.minecraft.world.entity.monster.*;
import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.client.event.EntityRenderersEvent;

@SuppressWarnings("unused")
@Mod(value = AnvilContent.MODID, dist = Dist.CLIENT)
public final class AnvilClient {{
    public AnvilClient(IEventBus modEventBus) {{
{regs_call}{gui_regs}{plugin_calls}    }}

    private static void registerRenderers(EntityRenderersEvent.RegisterRenderers event) {{
{regs}    }}

{classes}}}
"#,
        pkg = p.package
    )
}


/// Würfel-Modell: alle gleich → cube_all, sonst cube mit sechs Seiten
fn cube(model: &dyn Fn(&str, &[&str]) -> Value, ft: &[String; 6]) -> Value {
    if ft.iter().all(|x| x == &ft[0]) {
        model("minecraft:block/cube_all", &["all"])
    } else if ft[2..].iter().all(|x| x == &ft[2]) {
        let mut v = model("minecraft:block/cube_bottom_top", &["top", "bottom", "side"]);
        v["textures"]["particle"] = json!(ft[2]);
        v
    } else {
        let mut v = model("minecraft:block/cube", &["up", "down", "north", "south", "east", "west"]);
        v["textures"]["particle"] = json!(ft[2]);
        v
    }
}

/// Aufgelöste Seiten-Texturen: [oben, unten, nord, süd, ost, west]
fn face_textures(b: &BlockDef, own: &str, modid: &str, lib: &[String]) -> [String; 6] {
    let r = |x: &str| if !x.is_empty() && lib.iter().any(|l| l == x) { format!("{modid}:block/lib/{x}") } else { own.to_string() };
    let f = &b.faces;
    match f.mode.as_str() {
        "all" => std::array::from_fn(|_| r(&f.all)),
        "pillar" => [r(&f.top), r(&f.bottom), r(&f.side), r(&f.side), r(&f.side), r(&f.side)],
        "each" => [r(&f.top), r(&f.bottom), r(&f.north), r(&f.south), r(&f.east), r(&f.west)],
        _ => std::array::from_fn(|_| own.to_string()),
    }
}

/// Block mit eigenem 3D-Modell?
fn is_model(b: &BlockDef) -> bool {
    b.kind == "normal" && !b.ore.enabled && !b.model.is_empty() && !crate::abilities::is_custom(b)
}

/// Eigenes Modell aus Quadern (auch bei Blöcken mit Fähigkeiten)
fn has_cuboids(b: &BlockDef) -> bool {
    b.kind == "normal" && !b.ore.enabled && !b.model.is_empty()
}

/// Quader geordnet (from ≤ to) und auf 0–16 begrenzt
fn cuboid_box(c: &Cuboid) -> [f32; 6] {
    let mut r = [0.0; 6];
    for i in 0..3 {
        let (a, b) = (c.from[i].clamp(0.0, 16.0), c.to[i].clamp(0.0, 16.0));
        r[i] = a.min(b);
        r[i + 3] = a.max(b).max(a.min(b) + 0.01);
    }
    r
}

/// Quader um die Y-Achse drehen (Blickrichtung Norden = 0)
fn rotate_box(b: [f32; 6], facing: &str) -> [f32; 6] {
    let [x0, y0, z0, x1, y1, z1] = b;
    match facing {
        "east" => [16.0 - z1, y0, x0, 16.0 - z0, y1, x1],
        "south" => [16.0 - x1, y0, 16.0 - z1, 16.0 - x0, y1, 16.0 - z0],
        "west" => [z0, y0, 16.0 - x1, z1, y1, 16.0 - x0],
        _ => b,
    }
}

fn shape_expr(b: &BlockDef, facing: &str) -> String {
    let boxes: Vec<String> = b
        .model
        .iter()
        .map(|c| {
            let r = rotate_box(cuboid_box(c), facing);
            format!("Block.box({})", r.iter().map(|v| java_float(*v)).collect::<Vec<_>>().join(", "))
        })
        .collect();
    if boxes.len() == 1 {
        boxes[0].clone()
    } else {
        format!("Shapes.or({}, {})", boxes[0], boxes[1..].join(", "))
    }
}

/// Wie `shape_expr`, aber mit vollständigen Klassennamen
fn shape_expr_q(b: &BlockDef, facing: &str) -> String {
    shape_expr(b, facing).replace("Block.box(", "net.minecraft.world.level.block.Block.box(").replace("Shapes.or(", "net.minecraft.world.phys.shapes.Shapes.or(")
}

fn model_class(b: &BlockDef) -> String {
    let name: String = b
        .id
        .split('_')
        .map(|w| {
            let mut c = w.chars();
            c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
        })
        .collect();
    format!("AnvilModel{name}")
}

/// Block-Modell aus Quadern; jede Textur bekommt eine eigene Variable
fn cuboid_model(b: &BlockDef, own_tex: &str, modid: &str, own_blocks: &[String]) -> Value {
    let mut textures = serde_json::Map::new();
    textures.insert("particle".into(), json!(own_tex));
    textures.insert("t0".into(), json!(own_tex));
    let mut keys: Vec<String> = vec![String::new()];
    let mut elements = vec![];
    for c in &b.model {
        let tex = c.tex.trim().to_string();
        let idx = match keys.iter().position(|k| *k == tex) {
            Some(i) => i,
            None => {
                let path = if let Some((ns, name)) = tex.split_once(':') {
                    if ns == modid || own_blocks.iter().any(|x| x == name) && ns == modid {
                        format!("{ns}:block/{name}")
                    } else {
                        format!("{ns}:block/{name}")
                    }
                } else if own_blocks.iter().any(|x| *x == tex) {
                    format!("{modid}:block/{tex}")
                } else {
                    format!("minecraft:block/{tex}")
                };
                keys.push(tex.clone());
                textures.insert(format!("t{}", keys.len() - 1), json!(path));
                keys.len() - 1
            }
        };
        let [x0, y0, z0, x1, y1, z1] = cuboid_box(c);
        let t = format!("#t{idx}");
        let face = |cull: Option<&str>, uv: [f32; 4]| {
            let mut f = json!({ "texture": t, "uv": uv });
            if let Some(cf) = cull {
                f["cullface"] = json!(cf);
            }
            f
        };
        elements.push(json!({
            "from": [x0, y0, z0],
            "to": [x1, y1, z1],
            "faces": {
                "down": face((y0 <= 0.0).then_some("down"), [x0, 16.0 - z1, x1, 16.0 - z0]),
                "up": face((y1 >= 16.0).then_some("up"), [x0, z0, x1, z1]),
                "north": face((z0 <= 0.0).then_some("north"), [16.0 - x1, 16.0 - y1, 16.0 - x0, 16.0 - y0]),
                "south": face((z1 >= 16.0).then_some("south"), [x0, 16.0 - y1, x1, 16.0 - y0]),
                "west": face((x0 <= 0.0).then_some("west"), [z0, 16.0 - y1, z1, 16.0 - y0]),
                "east": face((x1 >= 16.0).then_some("east"), [16.0 - z1, 16.0 - y1, 16.0 - z0, 16.0 - y0])
            }
        }));
    }
    json!({ "parent": "minecraft:block/block", "textures": textures, "elements": elements })
}

fn java_str(s: &str) -> String {
    s.replace('\\', "\\\\").replace('"', "\\\"").replace('\n', "\\n").replace('\r', "")
}

/// Zusätzlicher Java-Code: Lager-Truhen, Brau-Rezepte und Ereignisse.
/// Rückgabe: (Felder, Importe, Aufrufe in register(), Methoden und Klassen)
fn generate_extras(p: &Project, c: &Content, api: &Api) -> (String, Vec<&'static str>, String, String) {
    let modid = &p.mod_id;
    let mut fields = String::new();
    let mut imports: Vec<&'static str> = vec![];
    let mut calls = String::new();
    let mut methods = String::new();
    let up = |s: &str| s.to_uppercase();

    // ---- Blöcke mit eigenem 3D-Modell ----
    let models: Vec<&BlockDef> = c.blocks.iter().filter(|b| is_model(b)).collect();
    if !models.is_empty() {
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.Direction",
            "net.minecraft.world.item.context.BlockPlaceContext",
            "net.minecraft.world.level.BlockGetter",
            "net.minecraft.world.level.block.HorizontalDirectionalBlock",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.level.block.state.StateDefinition",
            "net.minecraft.world.phys.shapes.CollisionContext",
            "net.minecraft.world.phys.shapes.Shapes",
            "net.minecraft.world.phys.shapes.VoxelShape",
        ]);
        for b in models {
            let cls = model_class(b);
            if b.rotate {
                methods.push_str(&format!(
                    r#"
    public static class {cls} extends HorizontalDirectionalBlock {{
        public static final MapCodec<{cls}> CODEC = simpleCodec({cls}::new);
        private static final VoxelShape NORTH = {n};
        private static final VoxelShape EAST = {e};
        private static final VoxelShape SOUTH = {s};
        private static final VoxelShape WEST = {w};

        public {cls}(BlockBehaviour.Properties properties) {{
            super(properties);
            registerDefaultState(stateDefinition.any().setValue(FACING, Direction.NORTH));
        }}

        @Override
        public MapCodec<{cls}> codec() {{
            return CODEC;
        }}

        @Override
        protected void createBlockStateDefinition(StateDefinition.Builder<net.minecraft.world.level.block.Block, BlockState> builder) {{
            builder.add(FACING);
        }}

        @Override
        public BlockState getStateForPlacement(BlockPlaceContext context) {{
            return defaultBlockState().setValue(FACING, context.getHorizontalDirection().getOpposite());
        }}

        @Override
        protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {{
            return switch (state.getValue(FACING)) {{
                case EAST -> EAST;
                case SOUTH -> SOUTH;
                case WEST -> WEST;
                default -> NORTH;
            }};
        }}
    }}
"#,
                    n = shape_expr(b, "north"),
                    e = shape_expr(b, "east"),
                    s = shape_expr(b, "south"),
                    w = shape_expr(b, "west"),
                ));
            } else {
                methods.push_str(&format!(
                    r#"
    public static class {cls} extends net.minecraft.world.level.block.Block {{
        public static final MapCodec<{cls}> CODEC = simpleCodec({cls}::new);
        private static final VoxelShape SHAPE = {shape};

        public {cls}(BlockBehaviour.Properties properties) {{
            super(properties);
        }}

        @Override
        public MapCodec<{cls}> codec() {{
            return CODEC;
        }}

        @Override
        protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext context) {{
            return SHAPE;
        }}
    }}
"#,
                    shape = shape_expr(b, "north"),
                ));
            }
        }
    }

    // ---- Block-Entities (Lager, Maschinen) teilen sich ein Register ----
    let storage: Vec<&BlockDef> = c.blocks.iter().filter(|b| b.kind == "storage").collect();
    let machines: Vec<&BlockDef> = c.blocks.iter().filter(|b| b.kind == "machine").collect();
    let power: Vec<&BlockDef> = c.blocks.iter().filter(|b| matches!(b.kind.as_str(), "battery" | "generator" | "cable")).collect();
    let electric = machines.iter().any(|b| b.machine.electric);
    let energy_api = crate::energy::EnergyApi { handler: api.lazy_props, value_io: api.value_io, props_tools: api.props_tools, materials_v2: api.materials_v2 };
    let bp_energy = c.blueprints.iter().filter(|b| b.enabled).flat_map(|b| b.nodes.iter()).any(|n| {
        matches!(n.kind.as_str(), "energy_add" | "energy_take") || n.props.values().any(|v| v == "energy_at_least" || v == "block_energy")
    });
    let ability: Vec<&BlockDef> = c.blocks.iter().filter(|b| crate::abilities::is_custom(b)).collect();
    let bp_block_nodes = c.blueprints.iter().filter(|b| b.enabled).flat_map(|b| b.nodes.iter()).any(|n| n.kind.starts_with("blk_") || n.kind.starts_with("val_blk"));
    let has_energy = !power.is_empty() || electric || bp_energy || !ability.is_empty() || bp_block_nodes;
    if has_energy {
        imports.extend(["net.minecraft.core.BlockPos", "net.minecraft.world.level.Level"]);
        methods.push_str(&crate::energy::helpers(&energy_api));
    }
    if !storage.is_empty() || !machines.is_empty() || !power.is_empty() || !ability.is_empty() {
        fields.push_str("    public static final DeferredRegister<BlockEntityType<?>> BLOCK_ENTITIES = DeferredRegister.create(Registries.BLOCK_ENTITY_TYPE, MODID);\n");
        calls.push_str("        BLOCK_ENTITIES.register(modEventBus);\n");
        imports.extend(["net.minecraft.world.level.block.entity.BlockEntityType"]);
    }
    let be_type = |cls: &str, blocks: &[&BlockDef]| -> String {
        let list: Vec<String> = blocks.iter().map(|b| format!("{}.get()", b.id.to_uppercase())).collect();
        if api.materials_v2 {
            format!("new BlockEntityType<>({cls}::new, {})", list.join(", "))
        } else {
            format!("BlockEntityType.Builder.of({cls}::new, {}).build(null)", list.join(", "))
        }
    };
    let on_remove_drop = if api.props_tools {
        String::new() // ab 1.21.5 lässt der Container seinen Inhalt selbst fallen
    } else {
        "        @Override\n        protected void onRemove(BlockState state, Level level, BlockPos pos, BlockState newState, boolean moved) {\n            if (!state.is(newState.getBlock()) && level.getBlockEntity(pos) instanceof Container container) Containers.dropContents(level, pos, container);\n            super.onRemove(state, level, pos, newState, moved);\n        }\n".to_string()
    };

    // ---- Lager-Truhen ----
    if !storage.is_empty() {
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.NonNullList",
            "net.minecraft.world.Container",
            "net.minecraft.world.Containers",
            "net.minecraft.world.ContainerHelper",
            "net.minecraft.world.InteractionResult",
            "net.minecraft.world.entity.player.Inventory",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.inventory.AbstractContainerMenu",
            "net.minecraft.world.inventory.ChestMenu",
            "net.minecraft.world.inventory.MenuType",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.block.entity.BlockEntity",
            "net.minecraft.world.level.block.entity.BlockEntityType",
            "net.minecraft.world.level.block.entity.RandomizableContainerBlockEntity",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.phys.BlockHitResult",
        ]);
        let ctor = be_type("AnvilStorageBlockEntity", &storage);
        fields.push_str(&format!(
            "    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<AnvilStorageBlockEntity>> STORAGE_BE = BLOCK_ENTITIES.register(\"storage\", () -> {ctor});\n\n"
        ));
        let on_remove = on_remove_drop.clone();
        let save_load = if api.value_io {
            imports.extend(["net.minecraft.world.level.storage.ValueInput", "net.minecraft.world.level.storage.ValueOutput"]);
            "        @Override\n        protected void loadAdditional(ValueInput input) {\n            super.loadAdditional(input);\n            items = NonNullList.withSize(getContainerSize(), ItemStack.EMPTY);\n            if (!tryLoadLootTable(input)) ContainerHelper.loadAllItems(input, items);\n        }\n\n        @Override\n        protected void saveAdditional(ValueOutput output) {\n            super.saveAdditional(output);\n            if (!trySaveLootTable(output)) ContainerHelper.saveAllItems(output, items);\n        }\n"
        } else {
            imports.extend(["net.minecraft.core.HolderLookup", "net.minecraft.nbt.CompoundTag"]);
            "        @Override\n        protected void loadAdditional(CompoundTag tag, HolderLookup.Provider registries) {\n            super.loadAdditional(tag, registries);\n            items = NonNullList.withSize(getContainerSize(), ItemStack.EMPTY);\n            if (!tryLoadLootTable(tag)) ContainerHelper.loadAllItems(tag, items, registries);\n        }\n\n        @Override\n        protected void saveAdditional(CompoundTag tag, HolderLookup.Provider registries) {\n            super.saveAdditional(tag, registries);\n            if (!trySaveLootTable(tag)) ContainerHelper.saveAllItems(tag, items, registries);\n        }\n"
        };
        methods.push_str(&format!(r#"
    /** Lager-Block: öffnet beim Rechtsklick eine Truhen-Oberfläche. */
    public static class AnvilStorageBlock extends BaseEntityBlock {{
        public static final MapCodec<AnvilStorageBlock> CODEC = simpleCodec(p -> new AnvilStorageBlock(3, p));
        private final int rows;

        public AnvilStorageBlock(int rows, BlockBehaviour.Properties properties) {{
            super(properties);
            this.rows = rows;
        }}

        public int rows() {{
            return rows;
        }}

        @Override
        protected MapCodec<? extends BaseEntityBlock> codec() {{
            return CODEC;
        }}

        @Override
        protected RenderShape getRenderShape(BlockState state) {{
            return RenderShape.MODEL;
        }}

        @Override
        public BlockEntity newBlockEntity(BlockPos pos, BlockState state) {{
            return new AnvilStorageBlockEntity(pos, state);
        }}

        @Override
        protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {{
            if (!level.isClientSide() && level.getBlockEntity(pos) instanceof AnvilStorageBlockEntity storage) player.openMenu(storage);
            return InteractionResult.SUCCESS;
        }}
{on_remove}    }}

    public static class AnvilStorageBlockEntity extends RandomizableContainerBlockEntity {{
        private NonNullList<ItemStack> items;

        public AnvilStorageBlockEntity(BlockPos pos, BlockState state) {{
            super(STORAGE_BE.get(), pos, state);
            int rows = state.getBlock() instanceof AnvilStorageBlock block ? block.rows() : 3;
            this.items = NonNullList.withSize(rows * 9, ItemStack.EMPTY);
        }}

        private int rows() {{
            return Math.max(1, Math.min(6, items.size() / 9));
        }}

        @Override
        public int getContainerSize() {{
            return items.size();
        }}

        @Override
        protected NonNullList<ItemStack> getItems() {{
            return items;
        }}

        @Override
        protected void setItems(NonNullList<ItemStack> items) {{
            this.items = items;
        }}

        @Override
        protected Component getDefaultName() {{
            return getBlockState().getBlock().getName();
        }}

        @Override
        protected AbstractContainerMenu createMenu(int id, Inventory inventory) {{
            MenuType<ChestMenu> type = switch (rows()) {{
                case 1 -> MenuType.GENERIC_9x1;
                case 2 -> MenuType.GENERIC_9x2;
                case 4 -> MenuType.GENERIC_9x4;
                case 5 -> MenuType.GENERIC_9x5;
                case 6 -> MenuType.GENERIC_9x6;
                default -> MenuType.GENERIC_9x3;
            }};
            return new ChestMenu(type, id, inventory, this, rows());
        }}

{save_load}    }}
"#));
    }

    let jq = |x: &str| format!("\"{}\"", java_str(x));
    // ---- Gemeinsame Helfer für eigene Rezepte (Werkbank, Maschine) ----
    let workbenches: Vec<&BlockDef> = c.blocks.iter().filter(|b| b.kind == "workbench").collect();
    if !workbenches.is_empty() || !machines.is_empty() || !power.is_empty() || !ability.is_empty() {
        let get_item = if api.materials_v2 { "getValue" } else { "get" };
        methods.push_str(&format!(r##"
    /** Passt der Stapel zu "ns:id" oder "#ns:tag"? Leer passt nur zu leer. */
    static boolean anvilMatches(ItemStack stack, String ingredient) {{
        if (ingredient == null || ingredient.isEmpty()) return stack.isEmpty();
        if (stack.isEmpty()) return false;
        if (ingredient.startsWith("#")) {{
            return stack.is(net.minecraft.tags.TagKey.create(net.minecraft.core.registries.Registries.ITEM, net.minecraft.resources.ResourceLocation.parse(ingredient.substring(1))));
        }}
        return net.minecraft.core.registries.BuiltInRegistries.ITEM.getKey(stack.getItem()).toString().equals(ingredient);
    }}

    static ItemStack anvilStack(String id, int count) {{
        net.minecraft.world.item.Item item = net.minecraft.core.registries.BuiltInRegistries.ITEM.{get_item}(net.minecraft.resources.ResourceLocation.parse(id));
        return item == net.minecraft.world.item.Items.AIR ? ItemStack.EMPTY : new ItemStack(item, Math.max(1, count));
    }}

    static String anvilBlockKey(net.minecraft.world.level.block.Block block) {{
        return net.minecraft.core.registries.BuiltInRegistries.BLOCK.getKey(block).getPath();
    }}
"##));
    }

    // ---- Werkbänke: Crafting-Oberfläche mit eigenen Rezepten ----
    if !workbenches.is_empty() {
        let mut recipes = String::new();
        for b in &workbenches {
            for r in &b.workbench_recipes {
                if !valid_ref(&r.result) || r.grid.iter().all(|g| g.trim().is_empty()) {
                    continue;
                }
                let mut grid: Vec<String> = r.grid.iter().take(9).map(|g| if valid_ref(g.trim()) { g.trim().to_string() } else { String::new() }).collect();
                grid.resize(9, String::new());
                let cells: Vec<String> = grid.iter().map(|g| jq(g)).collect();
                recipes.push_str(&format!(
                    "        new AnvilWorkbenchRecipe({}, {}, new String[]{{{}}}, {}, {}),\n",
                    jq(&b.id),
                    r.shaped,
                    cells.join(", "),
                    jq(&r.result),
                    r.count.clamp(1, 64)
                ));
            }
        }
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.world.InteractionResult",
            "net.minecraft.world.entity.player.Inventory",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.phys.BlockHitResult",
        ]);
        methods.push_str(&format!(r##"
    record AnvilWorkbenchRecipe(String block, boolean shaped, String[] grid, String result, int count) {{}}

    static final AnvilWorkbenchRecipe[] ANVIL_WORKBENCH_RECIPES = {{
{recipes}    }};

    /** Werkbank: öffnet ein 3×3-Raster. Neben den normalen Rezepten gelten hier eigene. */
    public static class AnvilWorkbenchBlock extends net.minecraft.world.level.block.Block {{
        public static final MapCodec<AnvilWorkbenchBlock> CODEC = simpleCodec(AnvilWorkbenchBlock::new);

        public AnvilWorkbenchBlock(BlockBehaviour.Properties properties) {{
            super(properties);
        }}

        @Override
        public MapCodec<AnvilWorkbenchBlock> codec() {{
            return CODEC;
        }}

        @Override
        protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {{
            if (!level.isClientSide()) {{
                String key = anvilBlockKey(this);
                player.openMenu(new net.minecraft.world.SimpleMenuProvider(
                        (id, inventory, p) -> new AnvilWorkbenchMenu(id, inventory, net.minecraft.world.inventory.ContainerLevelAccess.create(level, pos), p, key),
                        getName()));
            }}
            return InteractionResult.SUCCESS;
        }}
    }}

    public static class AnvilWorkbenchMenu extends net.minecraft.world.inventory.CraftingMenu {{
        private final Player anvilPlayer;
        private final net.minecraft.world.inventory.ContainerLevelAccess anvilAccess;
        private final String anvilKey;
        private AnvilWorkbenchRecipe anvilMatch;

        public AnvilWorkbenchMenu(int id, Inventory inventory, net.minecraft.world.inventory.ContainerLevelAccess access, Player player, String key) {{
            super(id, inventory, access);
            this.anvilPlayer = player;
            this.anvilAccess = access;
            this.anvilKey = key;
            // Ergebnis-Feld: eigene Rezepte selbst abrechnen, sonst wie gewohnt
            net.minecraft.world.inventory.Slot original = this.slots.get(0);
            net.minecraft.world.inventory.Slot result = new net.minecraft.world.inventory.Slot(original.container, original.getContainerSlot(), original.x, original.y) {{
                @Override
                public boolean mayPlace(ItemStack stack) {{
                    return false;
                }}

                @Override
                public ItemStack remove(int amount) {{
                    return anvilMatch != null ? super.remove(amount) : original.remove(amount);
                }}

                @Override
                public void onQuickCraft(ItemStack a, ItemStack b) {{
                    if (anvilMatch == null) original.onQuickCraft(a, b);
                }}

                @Override
                public void onTake(Player p, ItemStack stack) {{
                    if (anvilMatch != null) {{
                        for (int i = 1; i <= 9; i++) {{
                            if (!slots.get(i).getItem().isEmpty()) slots.get(i).remove(1);
                        }}
                        setChanged();
                    }} else {{
                        original.onTake(p, stack);
                    }}
                }}
            }};
            result.index = 0;
            this.slots.set(0, result);
        }}

        @Override
        public boolean stillValid(Player player) {{
            return anvilAccess.evaluate((level, pos) -> level.getBlockState(pos).getBlock() instanceof AnvilWorkbenchBlock
                    && player.distanceToSqr(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5) <= 64.0, true);
        }}

        @Override
        public void slotsChanged(net.minecraft.world.Container container) {{
            super.slotsChanged(container);
            if (!(anvilPlayer instanceof net.minecraft.server.level.ServerPlayer serverPlayer)) return;
            anvilMatch = anvilFind();
            if (anvilMatch != null) {{
                ItemStack out = anvilStack(anvilMatch.result(), anvilMatch.count());
                slots.get(0).container.setItem(0, out);
                setRemoteSlot(0, out);
                serverPlayer.connection.send(new net.minecraft.network.protocol.game.ClientboundContainerSetSlotPacket(containerId, incrementStateId(), 0, out));
            }}
        }}

        private AnvilWorkbenchRecipe anvilFind() {{
            ItemStack[] grid = new ItemStack[9];
            for (int i = 0; i < 9; i++) grid[i] = slots.get(1 + i).getItem();
            for (AnvilWorkbenchRecipe r : ANVIL_WORKBENCH_RECIPES) {{
                if (!r.block().equals(anvilKey)) continue;
                if (r.shaped() ? anvilShaped(r.grid(), grid) : anvilShapeless(r.grid(), grid)) return r;
            }}
            return null;
        }}

        /** Form zählt, Lage im Raster nicht (verschiebbar). */
        private static boolean anvilShaped(String[] pattern, ItemStack[] grid) {{
            int minX = 3, minY = 3, maxX = -1, maxY = -1;
            for (int i = 0; i < 9; i++) {{
                if (!pattern[i].isEmpty()) {{
                    minX = Math.min(minX, i % 3); maxX = Math.max(maxX, i % 3);
                    minY = Math.min(minY, i / 3); maxY = Math.max(maxY, i / 3);
                }}
            }}
            if (maxX < 0) return false;
            int w = maxX - minX + 1, h = maxY - minY + 1;
            for (int dy = 0; dy + h <= 3; dy++) {{
                for (int dx = 0; dx + w <= 3; dx++) {{
                    boolean ok = true;
                    for (int y = 0; y < 3 && ok; y++) {{
                        for (int x = 0; x < 3 && ok; x++) {{
                            int px = x - dx + minX, py = y - dy + minY;
                            boolean inside = x >= dx && x < dx + w && y >= dy && y < dy + h;
                            String want = inside ? pattern[py * 3 + px] : "";
                            ok = anvilMatches(grid[y * 3 + x], want);
                        }}
                    }}
                    if (ok) return true;
                }}
            }}
            return false;
        }}

        private static boolean anvilShapeless(String[] ingredients, ItemStack[] grid) {{
            java.util.List<String> need = new java.util.ArrayList<>();
            for (String s : ingredients) if (!s.isEmpty()) need.add(s);
            java.util.List<ItemStack> have = new java.util.ArrayList<>();
            for (ItemStack s : grid) if (!s.isEmpty()) have.add(s);
            if (need.size() != have.size() || need.isEmpty()) return false;
            return anvilAssign(need, have, 0, new boolean[have.size()]);
        }}

        private static boolean anvilAssign(java.util.List<String> need, java.util.List<ItemStack> have, int i, boolean[] used) {{
            if (i == need.size()) return true;
            for (int j = 0; j < have.size(); j++) {{
                if (!used[j] && anvilMatches(have.get(j), need.get(i))) {{
                    used[j] = true;
                    if (anvilAssign(need, have, i + 1, used)) return true;
                    used[j] = false;
                }}
            }}
            return false;
        }}
    }}
"##));
    }

    // ---- Maschinen: Ofen-Oberfläche mit eigenen Rezepten ----
    if !machines.is_empty() {
        let ctor = be_type("AnvilMachineBlockEntity", &machines);
        fields.push_str(&format!(
            "    public static final DeferredHolder<BlockEntityType<?>, BlockEntityType<AnvilMachineBlockEntity>> MACHINE_BE = BLOCK_ENTITIES.register(\"machine\", () -> {ctor});\n\n"
        ));
        let mut recipes = String::new();
        let mut fuel = String::new();
        for b in &machines {
            if b.machine.fuel {
                fuel.push_str(&format!("{}, ", jq(&b.id)));
            }
            for r in &b.machine.recipes {
                if !valid_ref(r.input.trim()) || !valid_ref(r.output.trim()) || r.output.starts_with('#') {
                    continue;
                }
                recipes.push_str(&format!(
                    "        new AnvilMachineRecipe({}, {}, {}, {}, {}, {}),\n",
                    jq(&b.id),
                    jq(r.input.trim()),
                    r.input_count.clamp(1, 64),
                    jq(r.output.trim()),
                    r.output_count.clamp(1, 64),
                    r.time.clamp(1, 72000)
                ));
            }
        }
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.NonNullList",
            "net.minecraft.world.Container",
            "net.minecraft.world.Containers",
            "net.minecraft.world.ContainerHelper",
            "net.minecraft.world.InteractionResult",
            "net.minecraft.world.entity.player.Inventory",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.inventory.AbstractContainerMenu",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.block.entity.BlockEntity",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.phys.BlockHitResult",
        ]);
        let burn = if api.materials_v2 { "level.fuelValues().burnDuration(stack)" } else { "stack.getBurnTime(net.minecraft.world.item.crafting.RecipeType.SMELTING)" };
        let mut sl_fields = vec![("AnvilLit", "litTime", "litTime = {v}"), ("AnvilLitTotal", "litDuration", "litDuration = {v}"), ("AnvilProgress", "progress", "progress = {v}"), ("AnvilTotal", "total", "total = {v}")];
        if has_energy {
            sl_fields.push(("AnvilEnergy", "energy.get()", "energy.set({v})"));
        }
        let save_load = crate::energy::save_load(&energy_api, &sl_fields, true);
        // Strom: Speicher je Maschine (Kapazität, Rate, Verbrauch pro Tick)
        let mut menergy = String::new();
        for b in machines.iter().filter(|b| b.machine.electric) {
            menergy.push_str(&format!("java.util.Map.entry({}, new int[] {{ {}, {}, {} }}), ", jq(&b.id), b.energy.capacity.clamp(1, 2_000_000_000), b.energy.rate.clamp(1, 1_000_000_000), b.energy.use_per_tick.min(1_000_000_000)));
        }
        let menergy = menergy.trim_end_matches(", ").to_string();
        let (energy_field, energy_init, energy_slot, energy_cap) = if has_energy {
            (
                format!("        final AnvilEnergy energy;\n        static final java.util.Map<String, int[]> ENERGY = java.util.Map.ofEntries({menergy});\n"),
                "            int[] cfg = ENERGY.getOrDefault(anvilBlockKey(state.getBlock()), new int[] { 0, 0, 0 });\n            energy = new AnvilEnergy(cfg[0], cfg[1], 0, this::setChanged);\n".to_string(),
                "energy.slot(index - 4)".to_string(),
                "\n        public AnvilEnergyCap cap(net.minecraft.core.Direction side) {\n            return energy.capacity() > 0 ? new AnvilEnergyCap(energy, true, false) : null;\n        }\n".to_string(),
            )
        } else {
            (String::new(), String::new(), "0".to_string(), String::new())
        };
        let energy_tick = if has_energy {
            "                int[] ecfg = ENERGY.get(key);\n                if (ecfg != null) {\n                    if (be.energy.get() >= ecfg[2]) {\n                        be.energy.take(ecfg[2]);\n                        be.litTime = be.litDuration = 1;\n                    } else be.litTime = 0;\n                } else if (!needsFuel) {"
        } else {
            "                if (!needsFuel) {"
        };
        let on_remove = on_remove_drop.clone();
        let open_machine = if machines.iter().any(|b| !b.machine.gui.is_empty() && c.guis.iter().any(|g| g.id == b.machine.gui && crate::gui::valid(g))) {
            "{\n                String anvilGui = ANVIL_MACHINE_GUI.get(anvilBlockKey(state.getBlock()));\n                if (anvilGui != null && player instanceof net.minecraft.server.level.ServerPlayer sp) anvilOpenGui(sp, anvilGui, machine, machine.guiData, pos, state.getBlock().getName());\n                else player.openMenu(machine);\n            }"
        } else {
            "player.openMenu(machine);"
        };
        methods.push_str(&format!(r##"
    record AnvilMachineRecipe(String block, String input, int inputCount, String output, int outputCount, int time) {{}}

    static final AnvilMachineRecipe[] ANVIL_MACHINE_RECIPES = {{
{recipes}    }};

    static final java.util.Set<String> ANVIL_MACHINE_FUEL = java.util.Set.of({fuel_list});

    /** Maschine: verarbeitet Eingabe → Ausgabe über die Zeit (Ofen-Oberfläche). */
    public static class AnvilMachineBlock extends BaseEntityBlock {{
        public static final MapCodec<AnvilMachineBlock> CODEC = simpleCodec(AnvilMachineBlock::new);

        public AnvilMachineBlock(BlockBehaviour.Properties properties) {{
            super(properties);
        }}

        @Override
        protected MapCodec<? extends BaseEntityBlock> codec() {{
            return CODEC;
        }}

        @Override
        protected RenderShape getRenderShape(BlockState state) {{
            return RenderShape.MODEL;
        }}

        @Override
        public BlockEntity newBlockEntity(BlockPos pos, BlockState state) {{
            return new AnvilMachineBlockEntity(pos, state);
        }}

        @Override
        public <T extends BlockEntity> net.minecraft.world.level.block.entity.BlockEntityTicker<T> getTicker(Level level, BlockState state, BlockEntityType<T> type) {{
            return level.isClientSide() ? null : createTickerHelper(type, MACHINE_BE.get(), AnvilMachineBlockEntity::serverTick);
        }}

        @Override
        protected InteractionResult useWithoutItem(BlockState state, Level level, BlockPos pos, Player player, BlockHitResult hit) {{
            if (!level.isClientSide() && level.getBlockEntity(pos) instanceof AnvilMachineBlockEntity machine) {open_machine}
            return InteractionResult.SUCCESS;
        }}
{on_remove}    }}

    public static class AnvilMachineBlockEntity extends net.minecraft.world.level.block.entity.BaseContainerBlockEntity {{
        private NonNullList<ItemStack> items = NonNullList.withSize(3, ItemStack.EMPTY);
        private int litTime, litDuration, progress, total;
        private final net.minecraft.world.inventory.ContainerData data = new net.minecraft.world.inventory.ContainerData() {{
            @Override
            public int get(int index) {{
                return switch (index) {{
                    case 0 -> litTime;
                    case 1 -> litDuration;
                    case 2 -> progress;
                    default -> total;
                }};
            }}

            @Override
            public void set(int index, int value) {{
                switch (index) {{
                    case 0 -> litTime = value;
                    case 1 -> litDuration = value;
                    case 2 -> progress = value;
                    default -> total = value;
                }}
            }}

            @Override
            public int getCount() {{
                return 4;
            }}
        }};
        /** Für eigene Oberflächen: zusätzlich Strom (Plätze 4–7) */
        final net.minecraft.world.inventory.ContainerData guiData = new net.minecraft.world.inventory.ContainerData() {{
            @Override
            public int get(int index) {{
                return index < 4 ? data.get(index) : {energy_slot};
            }}

            @Override
            public void set(int index, int value) {{
                if (index < 4) data.set(index, value);
            }}

            @Override
            public int getCount() {{
                return 8;
            }}
        }};
{energy_field}
        public AnvilMachineBlockEntity(BlockPos pos, BlockState state) {{
            super(MACHINE_BE.get(), pos, state);
{energy_init}        }}
{energy_cap}

        @Override
        public int getContainerSize() {{
            return 3;
        }}

        @Override
        protected NonNullList<ItemStack> getItems() {{
            return items;
        }}

        @Override
        protected void setItems(NonNullList<ItemStack> items) {{
            this.items = items;
        }}

        @Override
        protected Component getDefaultName() {{
            return getBlockState().getBlock().getName();
        }}

        @Override
        protected AbstractContainerMenu createMenu(int id, Inventory inventory) {{
            return new net.minecraft.world.inventory.FurnaceMenu(id, inventory, this, data);
        }}

        private static AnvilMachineRecipe find(String key, ItemStack input) {{
            for (AnvilMachineRecipe r : ANVIL_MACHINE_RECIPES) {{
                if (r.block().equals(key) && anvilMatches(input, r.input()) && input.getCount() >= r.inputCount()) return r;
            }}
            return null;
        }}

        private static int burnTime(Level level, ItemStack stack) {{
            return stack.isEmpty() ? 0 : {burn};
        }}

        public static void serverTick(Level level, BlockPos pos, BlockState state, AnvilMachineBlockEntity be) {{
            String key = anvilBlockKey(state.getBlock());
            boolean needsFuel = ANVIL_MACHINE_FUEL.contains(key);
            boolean changed = false;
            if (be.litTime > 0) be.litTime--;
            AnvilMachineRecipe r = find(key, be.items.get(0));
            ItemStack out = be.items.get(2);
            ItemStack result = r == null ? ItemStack.EMPTY : anvilStack(r.output(), r.outputCount());
            boolean fits = !result.isEmpty() && (out.isEmpty() || (ItemStack.isSameItemSameComponents(out, result) && out.getCount() + result.getCount() <= out.getMaxStackSize()));
            if (fits) {{
{energy_tick}
                    be.litTime = be.litDuration = 1;
                }} else if (be.litTime <= 0) {{
                    ItemStack fuel = be.items.get(1);
                    int burn = burnTime(level, fuel);
                    if (burn > 0) {{
                        be.litTime = be.litDuration = burn;
                        boolean bucket = fuel.is(net.minecraft.world.item.Items.LAVA_BUCKET);
                        fuel.shrink(1);
                        if (bucket) be.items.set(1, new ItemStack(net.minecraft.world.item.Items.BUCKET));
                        changed = true;
                    }}
                }}
                if (be.litTime > 0) {{
                    be.total = r.time();
                    be.progress++;
                    if (be.progress >= be.total) {{
                        be.progress = 0;
                        be.items.get(0).shrink(r.inputCount());
                        if (out.isEmpty()) be.items.set(2, result);
                        else out.grow(result.getCount());
                    }}
                    changed = true;
                }} else if (be.progress > 0) {{
                    be.progress = Math.max(0, be.progress - 2);
                    changed = true;
                }}
            }} else if (be.progress > 0) {{
                be.progress = 0;
                changed = true;
            }}
            if (changed) be.setChanged();
        }}

{save_load}    }}
"##, fuel_list = fuel.trim_end_matches(", ")));
    }

    // ---- Nachschlagen per ID (Registries sind zur Laufzeit fertig) ----
    let needs_lookup = !c.brewing.is_empty() || !c.events.is_empty();
    if needs_lookup {
        imports.extend([
            "net.minecraft.core.Holder",
            "net.minecraft.core.registries.BuiltInRegistries",
            "net.minecraft.sounds.SoundEvent",
            "net.minecraft.world.effect.MobEffect",
            "net.neoforged.neoforge.common.NeoForge",
        ]);
        let (eff, item, sound) = if api.materials_v2 {
            (
                "BuiltInRegistries.MOB_EFFECT.get(ResourceLocation.parse(id)).orElseThrow()",
                "BuiltInRegistries.ITEM.getValue(ResourceLocation.parse(id))",
                "BuiltInRegistries.SOUND_EVENT.getValue(ResourceLocation.parse(id))",
            )
        } else {
            (
                "BuiltInRegistries.MOB_EFFECT.getHolder(ResourceLocation.parse(id)).orElseThrow()",
                "BuiltInRegistries.ITEM.get(ResourceLocation.parse(id))",
                "BuiltInRegistries.SOUND_EVENT.get(ResourceLocation.parse(id))",
            )
        };
        methods.push_str(&format!(
            "\n    private static Holder<MobEffect> anvilEffect(String id) {{\n        return {eff};\n    }}\n\n    private static Item anvilItem(String id) {{\n        return {item};\n    }}\n\n    private static SoundEvent anvilSound(String id) {{\n        return {sound};\n    }}\n"
        ));
    }

    // ---- Blueprints ----
    // ---- Strom: Generatoren, Akkus, Kabel ----
    let has_guis_early = c.guis.iter().any(crate::gui::valid);
    if !power.is_empty() {
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.NonNullList",
            "net.minecraft.world.Container",
            "net.minecraft.world.Containers",
            "net.minecraft.world.ContainerHelper",
            "net.minecraft.world.InteractionResult",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.block.entity.BlockEntity",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.phys.BlockHitResult",
            "net.minecraft.network.chat.Component",
        ]);
        let pb: Vec<crate::energy::PowerBlock> = power
            .iter()
            .map(|b| crate::energy::PowerBlock { id: b.id.clone(), kind: b.kind.clone(), e: b.energy.clone(), gui: if c.guis.iter().any(|g| g.id == b.gui && crate::gui::valid(g)) { b.gui.clone() } else { String::new() } })
            .collect();
        let (pf, pm) = crate::energy::power_java(&energy_api, &pb, &be_type("AnvilPowerBlockEntity", &power), &on_remove_drop);
        fields.push_str(&pf);
        methods.push_str(&pm);
        methods.push_str(&if has_guis_early {
            "\n    static boolean anvilPowerGui(net.minecraft.server.level.ServerPlayer sp, String key, net.minecraft.world.Container c, net.minecraft.world.inventory.ContainerData data, BlockPos pos, Component title) {\n        if (!ANVIL_GUIS.containsKey(key)) return false;\n        anvilOpenGui(sp, key, c, data, pos, title);\n        return true;\n    }\n".to_string()
        } else {
            "\n    static boolean anvilPowerGui(net.minecraft.server.level.ServerPlayer sp, String key, net.minecraft.world.Container c, net.minecraft.world.inventory.ContainerData data, BlockPos pos, Component title) {\n        return false;\n    }\n".to_string()
        });
    }
    // ---- Blöcke mit Fähigkeiten ----
    if !ability.is_empty() {
        imports.extend([
            "com.mojang.serialization.MapCodec",
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.NonNullList",
            "net.minecraft.world.Container",
            "net.minecraft.world.Containers",
            "net.minecraft.world.ContainerHelper",
            "net.minecraft.world.InteractionResult",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.level.Level",
            "net.minecraft.server.level.ServerLevel",
            "net.minecraft.world.level.block.entity.BlockEntity",
            "net.minecraft.world.level.block.state.BlockState",
            "net.minecraft.world.phys.BlockHitResult",
            "net.minecraft.network.chat.Component",
            "net.minecraft.world.item.ItemStack",
        ]);
        for b in &ability {
            let shapes: Vec<(&str, String)> = if has_cuboids(b) {
                if crate::abilities::facing(b) == "horizontal" {
                    ["north", "east", "south", "west"].iter().map(|f| (*f, shape_expr_q(b, f))).collect()
                } else {
                    vec![("north", shape_expr_q(b, "north"))]
                }
            } else {
                vec![]
            };
            methods.push_str(&crate::abilities::block_class(b, &shapes, &on_remove_drop));
        }
        let burn = if api.materials_v2 { "level.fuelValues().burnDuration(stack)" } else { "stack.getBurnTime(net.minecraft.world.item.crafting.RecipeType.SMELTING)" };
        let (af, am) = crate::abilities::shared_java(&ability, &energy_api, &be_type("AnvilAbilityBlockEntity", &ability), has_guis_early, burn);
        fields.push_str(&af);
        methods.push_str(&am);
    }
    if !ability.is_empty() || bp_block_nodes {
        imports.extend(["net.minecraft.core.BlockPos", "net.minecraft.world.level.Level", "net.minecraft.world.level.block.state.BlockState", "net.minecraft.world.item.ItemStack"]);
        methods.push_str(&crate::abilities::bp_helpers(!ability.is_empty(), api.props_tools, api.value_io));
    }
    if !power.is_empty() || electric || !ability.is_empty() {
        let cap = if energy_api.handler { "net.neoforged.neoforge.capabilities.Capabilities.Energy.BLOCK" } else { "net.neoforged.neoforge.capabilities.Capabilities.EnergyStorage.BLOCK" };
        let mut regs = String::new();
        if !power.is_empty() {
            regs.push_str(&format!("        event.registerBlockEntity({cap}, POWER_BE.get(), (be, side) -> be.cap(side));\n"));
        }
        if electric {
            regs.push_str(&format!("        event.registerBlockEntity({cap}, MACHINE_BE.get(), (be, side) -> be.cap(side));\n"));
        }
        if !ability.is_empty() {
            regs.push_str("        anvilAbRegisterCaps(event);\n");
        }
        calls.push_str("        modEventBus.addListener(AnvilContent::anvilRegisterCaps);\n");
        methods.push_str(&format!("\n    private static void anvilRegisterCaps(net.neoforged.neoforge.capabilities.RegisterCapabilitiesEvent event) {{\n{regs}    }}\n"));
    }

    // ---- Eigene Oberflächen ----
    let has_guis = c.guis.iter().any(crate::gui::valid);
    if has_guis {
        let machine_guis: Vec<(String, String)> = c.blocks.iter().filter(|b| b.kind == "machine" && !b.machine.gui.is_empty()).map(|b| (b.id.clone(), b.machine.gui.clone())).collect();
        let (gf, gc, gm) = crate::gui::common_java(&c.guis, &machine_guis);
        fields.push_str(&gf);
        calls.push_str(&gc);
        methods.push_str(&gm);
        imports.extend(["net.minecraft.network.chat.Component", "net.minecraft.world.item.ItemStack", "net.minecraft.core.registries.Registries"]);
    }

    if c.blueprints.iter().any(|b| b.enabled) || has_guis {
        let mut own: std::collections::HashSet<String> = all_variants(c).iter().map(|v| v.id.clone()).collect();
        own.extend(c.items.iter().map(|i| i.id.clone()));
        own.extend(c.mobs.iter().map(|m| m.id.clone()));
        own.extend(c.dimensions.iter().map(|d| d.id.clone()));
        let vars = c.variables.iter().filter(|v| !v.name.trim().is_empty()).map(|v| (crate::blueprint::var_name(&v.name), v.clone())).collect();
        let bp_api = crate::blueprint::BpApi { get_value: api.materials_v2, modid: p.mod_id.clone(), package: p.package.clone(), own, vars, guis: c.guis.clone() };
        let (bi, bc, bm) = crate::blueprint::generate(&c.blueprints, &bp_api);
        imports.extend(bi);
        calls.push_str(&bc);
        methods.push_str(&bm);
    }
    // Plugin-Ereignisse (z. B. „Quest geschafft“): Verteiler, den der Code der Plugins aufruft
    if !methods.contains("static void anvilPluginEvent(") && used_plugins(c).iter().any(|pid| crate::plugins::has_code(pid)) {
        methods.push_str("\n    public static void anvilPluginEvent(String kind, net.minecraft.server.level.ServerLevel level, net.minecraft.world.entity.player.Player player, String message) {\n    }\n");
    }
    if !ability.is_empty() && !methods.contains("static boolean anvilBlockHook(") {
        methods.push_str("\n    static boolean anvilBlockHook(String kind, String block, ServerLevel level, BlockPos pos, Player player) {\n        return false;\n    }\n");
    }

    // ---- Brau-Rezepte ----
    if !c.brewing.is_empty() {
        imports.extend(["net.minecraft.world.item.alchemy.Potions", "net.neoforged.neoforge.event.brewing.RegisterBrewingRecipesEvent"]);
        calls.push_str("        NeoForge.EVENT_BUS.addListener(AnvilContent::registerBrewing);\n");
        let mut lines = String::new();
        for b in &c.brewing {
            let (i, o) = (b.input.trim().trim_start_matches("minecraft:"), b.output.trim().trim_start_matches("minecraft:"));
            if !valid_id(i) || !valid_id(o) || !valid_ref(b.ingredient.trim()) {
                continue;
            }
            lines.push_str(&format!(
                "        event.getBuilder().addMix(Potions.{}, anvilItem(\"{}\"), Potions.{});\n",
                up(i),
                java_str(b.ingredient.trim()),
                up(o)
            ));
        }
        methods.push_str(&format!("\n    private static void registerBrewing(RegisterBrewingRecipesEvent event) {{\n{lines}    }}\n"));
    }

    // ---- Ereignisse ----
    if !c.events.is_empty() {
        imports.extend([
            "net.minecraft.core.BlockPos",
            "net.minecraft.sounds.SoundSource",
            "net.minecraft.world.InteractionHand",
            "net.minecraft.world.effect.MobEffectInstance",
            "net.minecraft.world.entity.Entity",
            "net.minecraft.world.entity.LivingEntity",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.level.Level",
            "net.neoforged.neoforge.event.entity.living.LivingDeathEvent",
            "net.neoforged.neoforge.event.entity.living.LivingEntityUseItemEvent",
            "net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent",
            "net.neoforged.neoforge.event.entity.player.PlayerInteractEvent",
            "net.neoforged.neoforge.event.level.BlockEvent",
            "net.minecraft.world.level.block.state.BlockState",
        ]);
        let is_block = |id: &str| all_variants(c).iter().any(|v| v.id == id);
        let is_item = |id: &str| c.items.iter().any(|i| i.id == id);
        let is_mob = |id: &str| c.mobs.iter().any(|m| m.id == id);
        // Aktionen als Java-Code; Variablen: level, player (evtl. null), target (evtl. null), x, y, z
        let action_code = |a: &ActionDef| -> String {
            let who = if a.to == "target" { "target" } else { "player" };
            let v = java_str(a.value.trim());
            let amt = a.amount;
            match a.kind.as_str() {
                "effect" if valid_ref(a.value.trim()) => format!(
                    "            if ({who} != null) {who}.addEffect(new MobEffectInstance(anvilEffect(\"{v}\"), {}, {}));\n",
                    a.duration.clamp(1, 3600) * 20,
                    (amt.round() as i32 - 1).clamp(0, 9)
                ),
                "give_item" if valid_ref(a.value.trim()) => format!(
                    "            if (player != null) {{ ItemStack stack = new ItemStack(anvilItem(\"{v}\"), {}); if (!player.getInventory().add(stack)) player.drop(stack, false); }}\n",
                    (amt.round() as i32).clamp(1, 64)
                ),
                "message" => format!("            if (player != null) player.displayClientMessage(Component.literal(\"{v}\"), false);\n"),
                "sound" if valid_ref(a.value.trim()) => format!("            level.playSound(null, x, y, z, anvilSound(\"{v}\"), SoundSource.PLAYERS, 1.0f, 1.0f);\n"),
                "explode" => format!("            level.explode(null, x, y, z, {}, Level.ExplosionInteraction.TNT);\n", java_float(amt.clamp(0.5, 10.0))),
                "fire" => format!("            if ({who} != null) {who}.igniteForSeconds({}f);\n", a.duration.clamp(1, 60)),
                "xp" => format!("            if (player != null) player.giveExperiencePoints({});\n", (amt.round() as i32).clamp(1, 10000)),
                "heal" => format!("            if ({who} != null) {who}.heal({});\n", java_float(amt.clamp(0.5, 1000.0))),
                "launch" => format!(
                    "            if ({who} != null) {{ {who}.setDeltaMovement({who}.getDeltaMovement().add(0, {}, 0)); {who}.hurtMarked = true; }}\n",
                    java_float((amt * 0.5).clamp(0.1, 10.0))
                ),
                _ => String::new(),
            }
        };
        let body = |e: &EventDef| -> String { e.actions.iter().map(action_code).collect::<String>() };
        let mut handlers: Vec<(&str, &str, String, String)> = vec![];
        // (Methodenname, Ereignisklasse, Vorspann, Bedingungen)
        for (trigger, method, class, head) in [
            ("right_click_block", "onRightClickBlock", "PlayerInteractEvent.RightClickBlock",
             "        if (event.getHand() != InteractionHand.MAIN_HAND) return;\n        Level level = event.getLevel();\n        if (level.isClientSide()) return;\n        Player player = event.getEntity();\n        LivingEntity target = player;\n        BlockPos pos = event.getPos();\n        double x = pos.getX() + 0.5, y = pos.getY() + 0.5, z = pos.getZ() + 0.5;\n        BlockState state = level.getBlockState(pos);\n"),
            ("right_click_item", "onRightClickItem", "PlayerInteractEvent.RightClickItem",
             "        Level level = event.getLevel();\n        if (level.isClientSide()) return;\n        Player player = event.getEntity();\n        LivingEntity target = player;\n        double x = player.getX(), y = player.getY(), z = player.getZ();\n        ItemStack stack0 = event.getItemStack();\n"),
            ("break_block", "onBreakBlock", "BlockEvent.BreakEvent",
             "        if (!(event.getLevel() instanceof Level level) || level.isClientSide()) return;\n        Player player = event.getPlayer();\n        LivingEntity target = player;\n        BlockPos pos = event.getPos();\n        double x = pos.getX() + 0.5, y = pos.getY() + 0.5, z = pos.getZ() + 0.5;\n        BlockState state = event.getState();\n"),
            ("place_block", "onPlaceBlock", "BlockEvent.EntityPlaceEvent",
             "        if (!(event.getLevel() instanceof Level level) || level.isClientSide()) return;\n        Player player = event.getEntity() instanceof Player p0 ? p0 : null;\n        LivingEntity target = player;\n        BlockPos pos = event.getPos();\n        double x = pos.getX() + 0.5, y = pos.getY() + 0.5, z = pos.getZ() + 0.5;\n        BlockState state = event.getPlacedBlock();\n"),
            ("use_item", "onUseItem", "LivingEntityUseItemEvent.Finish",
             "        Level level = event.getEntity().level();\n        if (level.isClientSide()) return;\n        Player player = event.getEntity() instanceof Player p0 ? p0 : null;\n        LivingEntity target = event.getEntity();\n        double x = target.getX(), y = target.getY(), z = target.getZ();\n        ItemStack stack0 = event.getItem();\n"),
            ("entity_hurt", "onEntityHurt", "LivingIncomingDamageEvent",
             "        LivingEntity target = event.getEntity();\n        Level level = target.level();\n        if (level.isClientSide()) return;\n        Player player = event.getSource().getEntity() instanceof Player p0 ? p0 : null;\n        double x = target.getX(), y = target.getY(), z = target.getZ();\n        ItemStack stack0 = player != null ? player.getMainHandItem() : ItemStack.EMPTY;\n"),
            ("entity_killed", "onEntityKilled", "LivingDeathEvent",
             "        LivingEntity target = event.getEntity();\n        Level level = target.level();\n        if (level.isClientSide()) return;\n        Player player = event.getSource().getEntity() instanceof Player p0 ? p0 : null;\n        double x = target.getX(), y = target.getY(), z = target.getZ();\n        ItemStack stack0 = player != null ? player.getMainHandItem() : ItemStack.EMPTY;\n"),
        ] {
            let mut conds = String::new();
            for e in c.events.iter().filter(|e| e.trigger == trigger) {
                let t = e.target.trim();
                let k = up(t);
                let check = match trigger {
                    "right_click_block" | "break_block" | "place_block" if is_block(t) => format!("state.is({k}.get())"),
                    "right_click_item" | "use_item" if is_item(t) => format!("stack0.is({k}.get())"),
                    "entity_hurt" | "entity_killed" if is_mob(t) => format!("target.getType() == {k}.get()"),
                    "entity_hurt" | "entity_killed" if is_item(t) => format!("stack0.is({k}.get())"),
                    _ => continue,
                };
                let cancel = if e.cancel && trigger != "use_item" && trigger != "entity_killed" { "            event.setCanceled(true);\n" } else { "" };
                conds.push_str(&format!("        if ({check}) {{\n{}{cancel}        }}\n", body(e)));
            }
            if !conds.is_empty() {
                handlers.push((method, class, head.to_string(), conds));
            }
        }
        for (method, class, head, conds) in handlers {
            calls.push_str(&format!("        NeoForge.EVENT_BUS.addListener(AnvilContent::{method});\n"));
            methods.push_str(&format!("\n    private static void {method}({class} event) {{\n{head}{conds}    }}\n"));
        }
        let _ = modid;
    }
    // ---- Weltgenerierung: eigene Dichtefunktion „Abstand zur Mitte“ ----
    if crate::dimension::uses_distance(&c.dimensions) {
        imports.extend([
            "com.mojang.serialization.Codec",
            "com.mojang.serialization.MapCodec",
            "com.mojang.serialization.codecs.RecordCodecBuilder",
            "net.minecraft.util.KeyDispatchDataCodec",
            "net.minecraft.world.level.levelgen.DensityFunction",
        ]);
        fields.push_str("    public static final DeferredRegister<MapCodec<? extends DensityFunction>> DENSITY_TYPES = DeferredRegister.create(Registries.DENSITY_FUNCTION_TYPE, MODID);\n");
        fields.push_str("    public static final DeferredHolder<MapCodec<? extends DensityFunction>, MapCodec<AnvilDistance>> DISTANCE_TYPE = DENSITY_TYPES.register(\"distance\", () -> AnvilDistance.CODEC.codec());\n\n");
        calls.push_str("        DENSITY_TYPES.register(modEventBus);\n");
        methods.push_str(r#"
    /** Abstand zur Mitte (für die Geländeformel), geteilt durch „scale“ */
    public record AnvilDistance(double centerX, double centerZ, double scale) implements DensityFunction.SimpleFunction {
        public static final KeyDispatchDataCodec<AnvilDistance> CODEC = KeyDispatchDataCodec.of(RecordCodecBuilder.mapCodec(i -> i.group(
                Codec.DOUBLE.fieldOf("center_x").forGetter(AnvilDistance::centerX),
                Codec.DOUBLE.fieldOf("center_z").forGetter(AnvilDistance::centerZ),
                Codec.DOUBLE.fieldOf("scale").forGetter(AnvilDistance::scale)).apply(i, AnvilDistance::new)));

        @Override
        public double compute(DensityFunction.FunctionContext ctx) {
            double dx = ctx.blockX() - centerX, dz = ctx.blockZ() - centerZ;
            return Math.sqrt(dx * dx + dz * dz) / Math.max(1.0E-6, scale);
        }

        @Override
        public double minValue() {
            return 0.0;
        }

        @Override
        public double maxValue() {
            return 1.0E7;
        }

        @Override
        public KeyDispatchDataCodec<? extends DensityFunction> codec() {
            return CODEC;
        }
    }
"#);
    }

    // ---- Anreise: sichere Ankunft + Portale ----
    if !c.dimensions.is_empty() || !c.blueprints.is_empty() || !c.guis.is_empty() {
        let own: Vec<String> = all_variants(c).iter().map(|v| v.id.clone()).collect();
        let resolve = |s: &str| -> String {
            if s.contains(':') {
                s.to_string()
            } else if own.iter().any(|b| b == s) || c.items.iter().any(|i| i.id == s) {
                format!("{modid}:{s}")
            } else {
                format!("minecraft:{s}")
            }
        };
        imports.extend([
            "net.minecraft.core.BlockPos",
            "net.minecraft.core.registries.BuiltInRegistries",
            "net.minecraft.core.registries.Registries",
            "net.minecraft.resources.ResourceKey",
            "net.minecraft.resources.ResourceLocation",
            "net.minecraft.server.level.ServerLevel",
            "net.minecraft.world.entity.player.Player",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.block.state.BlockState",
            "net.neoforged.neoforge.common.NeoForge",
        ]);
        let dims: Vec<crate::dimension::DimDef> = c.dimensions.iter().filter(|d| valid_id(&d.id)).cloned().collect();
        methods.push_str(&crate::portal::arrival_java(&dims, modid, &resolve).replace("@GET@", if api.materials_v2 { "getValue" } else { "get" }));
        let papi = crate::portal::PortalApi { get_value: api.materials_v2, lazy_props: api.lazy_props };
        let (pf, pc, pm) = crate::portal::portal_java(&dims, modid, &resolve, &papi);
        fields.push_str(&pf);
        calls.push_str(&pc);
        methods.push_str(&pm);
    }

    (fields, imports, calls, methods)
}

fn generate_java(p: &Project, c: &Content) -> String {
    let modid = &p.mod_id;
    let api = api(p);
    let mut fields = String::new();
    let mut tab = String::new();
    // zusätzliche Kreativ-Tabs: ID → (Zeilen, erstes Element)
    let mut extra_tabs: std::collections::BTreeMap<String, (String, String)> = std::collections::BTreeMap::new();
    let known_tabs: Vec<String> = c.tabs.iter().filter(|t| tab_id_ok(&t.id)).map(|t| t.id.clone()).collect();
    let push_tab = |main: &mut String, extra: &mut std::collections::BTreeMap<String, (String, String)>, which: &str, line: String, field: String| {
        if which == "none" {
            return;
        }
        if !which.is_empty() && known_tabs.iter().any(|t| t == which) {
            let e = extra.entry(which.to_string()).or_insert_with(|| (String::new(), field));
            e.0.push_str(&line);
        } else {
            main.push_str(&line);
        }
    };
    let up = |s: &str| s.to_uppercase();
    let lazy = api.lazy_props;
    let lz = move |e: String| if lazy { format!("() -> {e}") } else { e };

    for v in all_variants(c) {
        let b = v.base;
        let k = up(&v.id);
        let base_k = up(&b.id);
        let mut props = block_props(b, v.shape == "deepslate");
        if matches!(v.shape, "button" | "pressure_plate") {
            props.push_str(if api.lazy_props { ".noCollision()" } else { ".noCollission()" });
        }
        let props = if api.lazy_props { format!("() -> {props}") } else { props };
        let set_type = if b.material == "wood" { "OAK" } else if b.material == "metal" { "IRON" } else { "STONE" };
        let (ty, reg) = match v.shape {
            "block" if crate::abilities::is_custom(b) => (crate::abilities::class_name(b), format!("BLOCKS.registerBlock(\"{}\", {}::new, {props})", v.id, crate::abilities::class_name(b))),
            "block" if is_model(b) => (model_class(b), format!("BLOCKS.registerBlock(\"{}\", {}::new, {props})", v.id, model_class(b))),
            "block" if b.kind == "lamp" => ("RedstoneLampBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", RedstoneLampBlock::new, {props})", v.id)),
            "block" if b.kind == "workbench" => ("AnvilWorkbenchBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", AnvilWorkbenchBlock::new, {props})", v.id)),
            "block" if b.kind == "machine" => ("AnvilMachineBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", AnvilMachineBlock::new, {props})", v.id)),
            "block" if b.kind == "generator" => ("AnvilGeneratorBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", AnvilGeneratorBlock::new, {props})", v.id)),
            "block" if b.kind == "battery" => ("AnvilBatteryBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", AnvilBatteryBlock::new, {props})", v.id)),
            "block" if b.kind == "cable" => ("AnvilCableBlock".to_string(), format!("BLOCKS.registerBlock(\"{}\", AnvilCableBlock::new, {props})", v.id)),
            "block" if b.kind == "storage" => (
                "AnvilStorageBlock".to_string(),
                format!("BLOCKS.registerBlock(\"{}\", p -> new AnvilStorageBlock({}, p), {props})", v.id, b.rows.clamp(1, 6)),
            ),
            "button" => (
                "ButtonBlock".into(),
                format!("BLOCKS.registerBlock(\"{}\", p -> new ButtonBlock(BlockSetType.{set_type}, {}, p), {props})", v.id, if b.material == "wood" { 30 } else { 20 }),
            ),
            "pressure_plate" => ("PressurePlateBlock".into(), format!("BLOCKS.registerBlock(\"{}\", p -> new PressurePlateBlock(BlockSetType.{set_type}, p), {props})", v.id)),
            "block" if b.ore.enabled => (
                "DropExperienceBlock".to_string(),
                format!("BLOCKS.registerBlock(\"{}\", p -> new DropExperienceBlock(UniformInt.of({}, {}), p), {props})", v.id, b.ore.xp_min, b.ore.xp_max.max(b.ore.xp_min)),
            ),
            "deepslate" => (
                "DropExperienceBlock".to_string(),
                format!("BLOCKS.registerBlock(\"{}\", p -> new DropExperienceBlock(UniformInt.of({}, {}), p), {props})", v.id, b.ore.xp_min, b.ore.xp_max.max(b.ore.xp_min)),
            ),
            "stairs" => ("StairBlock".into(), format!("BLOCKS.registerBlock(\"{}\", p -> new StairBlock({base_k}.get().defaultBlockState(), p), {props})", v.id)),
            "slab" => ("SlabBlock".into(), format!("BLOCKS.registerBlock(\"{}\", SlabBlock::new, {props})", v.id)),
            "wall" => ("WallBlock".into(), format!("BLOCKS.registerBlock(\"{}\", WallBlock::new, {props})", v.id)),
            "fence" => ("FenceBlock".into(), format!("BLOCKS.registerBlock(\"{}\", FenceBlock::new, {props})", v.id)),
            _ => ("Block".into(), format!("BLOCKS.registerSimpleBlock(\"{}\", {props})", v.id)),
        };
        fields.push_str(&format!(
            "    public static final DeferredBlock<{ty}> {k} = {reg};\n    public static final DeferredItem<BlockItem> {k}_ITEM = ITEMS.registerSimpleBlockItem(\"{id}\", {k});\n\n",
            id = v.id
        ));
        push_tab(&mut tab, &mut extra_tabs, &b.tab, format!("                output.accept({k}_ITEM.get());\n"), format!("{k}_ITEM"));
    }

    // Reparatur-Tags (data/<modid>/tags/item/repairs_<x>.json)
    let repair_tag = |key: &str| format!("TagKey.create(Registries.ITEM, ResourceLocation.fromNamespaceAndPath(MODID, \"repairs_{key}\"))");

    // Rüstungsmaterialien
    for (mat, pieces) in armor_sets(c) {
        let first = pieces[0];
        let mk = format!("ARMOR_{}", up(&mat));
        let defense = |slot: &str| pieces.iter().find(|i| i.armor_slot == slot).map(|i| i.defense.min(30)).unwrap_or(0);
        let ench = first.enchantability.clamp(1, 50);
        let tough = java_float(first.toughness.clamp(0.0, 20.0));
        let kb = java_float(first.knockback_resistance.clamp(0.0, 1.0));
        if api.materials_v2 {
            fields.push_str(&format!(
                "    public static final ArmorMaterial {mk} = new ArmorMaterial({dur}, Map.of(ArmorType.BOOTS, {b}, ArmorType.LEGGINGS, {l}, ArmorType.CHESTPLATE, {c}, ArmorType.HELMET, {h}, ArmorType.BODY, {c}), {ench}, SoundEvents.ARMOR_EQUIP_IRON, {tough}, {kb}, {tag}, ResourceKey.create(EquipmentAssets.ROOT_ID, ResourceLocation.fromNamespaceAndPath(MODID, \"{mat}\")));\n\n",
                dur = first.durability.clamp(1, 200),
                b = defense("boots"),
                l = defense("leggings"),
                c = defense("chestplate"),
                h = defense("helmet"),
                tag = repair_tag(&mat)
            ));
        } else {
            fields.push_str(&format!(
                "    public static final DeferredHolder<ArmorMaterial, ArmorMaterial> {mk} = ARMOR_MATERIALS.register(\"{mat}\", () -> new ArmorMaterial(Util.make(new EnumMap<>(ArmorItem.Type.class), m -> {{\n        m.put(ArmorItem.Type.BOOTS, {b});\n        m.put(ArmorItem.Type.LEGGINGS, {l});\n        m.put(ArmorItem.Type.CHESTPLATE, {c});\n        m.put(ArmorItem.Type.HELMET, {h});\n        m.put(ArmorItem.Type.BODY, {c});\n    }}), {ench}, SoundEvents.ARMOR_EQUIP_IRON, () -> Ingredient.of({tag}), List.of(new ArmorMaterial.Layer(ResourceLocation.fromNamespaceAndPath(MODID, \"{mat}\"))), {tough}, {kb}));\n\n",
                b = defense("boots"),
                l = defense("leggings"),
                c = defense("chestplate"),
                h = defense("helmet"),
                tag = repair_tag(&mat)
            ));
        }
    }

    for i in &c.items {
        let k = up(&i.id);
        let mut props = String::from("new Item.Properties()");
        if i.kind == "basic" {
            props.push_str(&format!(".stacksTo({})", i.stack_size.clamp(1, 99)));
        }
        if i.rarity != "common" {
            props.push_str(&format!(".rarity(Rarity.{})", i.rarity.to_uppercase()));
        }
        if i.food && i.kind == "basic" {
            props.push_str(&format!(
                ".food(new FoodProperties.Builder().nutrition({}).saturationModifier({}).build())",
                i.nutrition.min(20),
                java_float(i.saturation.max(0.0))
            ));
        }
        match i.kind.as_str() {
            "tool" => {
                let mk = format!("TOOL_{k}");
                let tag = incorrect_tag(&i.tool_tier);
                let uses = i.durability.clamp(1, 100_000);
                let speed = java_float(i.mining_speed.clamp(0.1, 100.0));
                let ench = i.enchantability.clamp(1, 50);
                let dmg = (i.attack_damage - 1.0).clamp(0.0, 1000.0);
                let spd = java_float((i.attack_speed - 4.0).clamp(-3.95, 20.0));
                if api.materials_v2 {
                    fields.push_str(&format!(
                        "    private static final ToolMaterial {mk} = new ToolMaterial(BlockTags.{tag}, {uses}, {speed}, 0.0f, {ench}, {});\n",
                        repair_tag(&i.id)
                    ));
                } else {
                    fields.push_str(&format!(
                        "    private static final Tier {mk} = new SimpleTier(BlockTags.{tag}, {uses}, {speed}, 0.0f, {ench}, () -> Ingredient.of({}));\n",
                        repair_tag(&i.id)
                    ));
                }
                let class = match i.tool_type.as_str() {
                    "pickaxe" => "PickaxeItem",
                    "axe" => "AxeItem",
                    "shovel" => "ShovelItem",
                    "hoe" => "HoeItem",
                    _ => "SwordItem",
                };
                let d = java_float(dmg);
                let reg = if api.props_tools {
                    match i.tool_type.as_str() {
                        "sword" | "pickaxe" => {
                            format!("ITEMS.registerItem(\"{id}\", p -> new Item(p.{t}({mk}, {d}, {spd})), {})", lz(props.clone()), t = i.tool_type, id = i.id)
                        }
                        _ => format!("ITEMS.registerItem(\"{id}\", p -> new {class}({mk}, {d}, {spd}, p), {})", lz(props.clone()), id = i.id),
                    }
                } else if api.materials_v2 {
                    format!("ITEMS.registerItem(\"{id}\", p -> new {class}({mk}, {d}, {spd}, p), {})", lz(props.clone()), id = i.id)
                } else {
                    let attrs = if i.tool_type == "sword" {
                        format!("SwordItem.createAttributes({mk}, {}, {spd})", dmg.round() as i64)
                    } else {
                        format!("DiggerItem.createAttributes({mk}, {d}, {spd})")
                    };
                    format!("ITEMS.registerItem(\"{id}\", p -> new {class}({mk}, p), {props}.attributes({attrs}))", id = i.id)
                };
                let ty = if api.props_tools && matches!(i.tool_type.as_str(), "sword" | "pickaxe") { "Item" } else { class };
                fields.push_str(&format!("    public static final DeferredItem<{ty}> {k} = {reg};\n\n"));
            }
            "armor" => {
                let mk = format!("ARMOR_{}", up(&i.armor_material));
                let at = armor_type(&i.armor_slot, &api);
                let (ty, reg) = if api.props_tools {
                    ("Item", format!("ITEMS.registerItem(\"{id}\", p -> new Item(p.humanoidArmor({mk}, {at})), {})", lz(props.clone()), id = i.id))
                } else if api.materials_v2 {
                    ("ArmorItem", format!("ITEMS.registerItem(\"{id}\", p -> new ArmorItem({mk}, {at}, p), {props})", id = i.id))
                } else {
                    let dur = c.items.iter().find(|x| x.kind == "armor" && x.armor_material == i.armor_material).map(|x| x.durability).unwrap_or(15).clamp(1, 200);
                    ("ArmorItem", format!("ITEMS.registerItem(\"{id}\", p -> new ArmorItem({mk}, {at}, p), {props}.durability({at}.getDurability({dur})))", id = i.id))
                };
                fields.push_str(&format!("    public static final DeferredItem<{ty}> {k} = {reg};\n\n"));
            }
            _ => {
                fields.push_str(&format!("    public static final DeferredItem<Item> {k} = ITEMS.registerSimpleItem(\"{id}\", {});\n\n", lz(props.clone()), id = i.id));
            }
        }
        push_tab(&mut tab, &mut extra_tabs, &i.tab, format!("                output.accept({k}.get());\n"), k.clone());
    }

    // Kreaturen
    let mut mob_classes = String::new();
    let mut attr_lines = String::new();
    let mut spawn_lines = String::new();
    for m in &c.mobs {
        let k = up(&m.id);
        let class = format!("{}Entity", camel(&m.id));
        let (base, cat, w, h, _, rule) = mob_base(&m.model);
        let key = if api.materials_v2 {
            format!("ResourceKey.create(Registries.ENTITY_TYPE, ResourceLocation.fromNamespaceAndPath(MODID, \"{}\"))", m.id)
        } else {
            format!("\"{}\"", m.id)
        };
        fields.push_str(&format!(
            "    public static final DeferredHolder<EntityType<?>, EntityType<{class}>> {k} = ENTITIES.register(\"{id}\", () -> EntityType.Builder.of({class}::new, MobCategory.{cat}).sized({w}, {h}).build({key}));\n",
            id = m.id,
            w = java_float(w),
            h = java_float(h)
        ));
        let egg = if api.lazy_props {
            // ab 1.21.9: Kreatur steckt in den Item-Eigenschaften
            format!("p -> new SpawnEggItem(p.spawnEgg({k}.get()))")
        } else if api.materials_v2 {
            // 1.21.2–1.21.8: Farben kommen aus items/*.json
            format!("p -> new SpawnEggItem({k}.get(), p)")
        } else {
            format!("p -> new DeferredSpawnEggItem({k}, 0x{:06x}, 0x{:06x}, p)", parse_color(&m.egg_primary), parse_color(&m.egg_secondary))
        };
        fields.push_str(&format!(
            "    public static final DeferredItem<Item> {k}_SPAWN_EGG = ITEMS.registerItem(\"{id}_spawn_egg\", {egg}, {});\n\n",
            lz("new Item.Properties()".to_string()),
            id = m.id
        ));
        tab.push_str(&format!("                output.accept({k}_SPAWN_EGG.get());\n"));

        let create = if api.materials_v2 { "create(level, EntitySpawnReason.BREEDING)" } else { "create(level)" };
        let body = match m.model.as_str() {
            "cow" | "pig" | "chicken" => format!(
                "\n        @Override\n        public {base} getBreedOffspring(ServerLevel level, AgeableMob partner) {{\n            return {k}.get().{create};\n        }}\n"
            ),
            "zombie" => "\n        @Override\n        protected boolean convertsInWater() {\n            return false;\n        }\n".to_string(),
            _ => String::new(),
        };
        mob_classes.push_str(&format!(
            "    public static class {class} extends {base} {{\n        public {class}(EntityType<? extends {base}> type, Level level) {{\n            super(type, level);\n        }}\n{body}    }}\n\n"
        ));
        let mut attrs = format!(
            "{base}.createAttributes().add(Attributes.MAX_HEALTH, {:.1}).add(Attributes.MOVEMENT_SPEED, {:.3})",
            m.health.clamp(1.0, 1024.0),
            m.speed.clamp(0.01, 2.0)
        );
        if is_hostile(&m.model) {
            attrs.push_str(&format!(".add(Attributes.ATTACK_DAMAGE, {:.1})", m.attack_damage.clamp(0.0, 1000.0)));
        }
        attr_lines.push_str(&format!("        event.put({k}.get(), {attrs}.build());\n"));
        spawn_lines.push_str(&format!(
            "        event.register({k}.get(), SpawnPlacementTypes.ON_GROUND, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES, {rule}, RegisterSpawnPlacementsEvent.Operation.REPLACE);\n"
        ));
    }

    let icon = c
        .items
        .first()
        .map(|i| i.id.to_uppercase())
        .or_else(|| c.blocks.first().map(|b| format!("{}_ITEM", b.id.to_uppercase())))
        .or_else(|| c.mobs.first().map(|m| format!("{}_SPAWN_EGG", m.id.to_uppercase())));
    let icon = match c.tab_icon.as_str() {
        "" => icon,
        id => {
            if c.items.iter().any(|i| i.id == id) {
                Some(id.to_uppercase())
            } else if all_variants(c).iter().any(|v| v.id == id) {
                Some(format!("{}_ITEM", id.to_uppercase()))
            } else {
                icon
            }
        }
    };
    let tab_def = match icon {
        Some(icon) => format!(
            "    public static final DeferredHolder<CreativeModeTab, CreativeModeTab> TAB = TABS.register(\"anvil_tab\", () -> CreativeModeTab.builder()\n            .title(Component.translatable(\"itemGroup.{modid}.anvil\"))\n            .icon(() -> {icon}.get().getDefaultInstance())\n            .displayItems((parameters, output) -> {{\n{tab}            }})\n            .build());\n\n"
        ),
        None => String::new(),
    };
    let mut tab_def = tab_def;
    for t in c.tabs.iter().filter(|t| tab_id_ok(&t.id)) {
        let Some((lines, first)) = extra_tabs.get(&t.id) else { continue };
        let icon = if c.items.iter().any(|i| i.id == t.icon) {
            t.icon.to_uppercase()
        } else if all_variants(c).iter().any(|v| v.id == t.icon) {
            format!("{}_ITEM", t.icon.to_uppercase())
        } else {
            first.clone()
        };
        tab_def.push_str(&format!(
            "    public static final DeferredHolder<CreativeModeTab, CreativeModeTab> TAB_{up} = TABS.register(\"tab_{id}\", () -> CreativeModeTab.builder()\n            .title(Component.translatable(\"itemGroup.{modid}.{id}\"))\n            .icon(() -> {icon}.get().getDefaultInstance())\n            .displayItems((parameters, output) -> {{\n{lines}            }})\n            .build());\n\n",
            up = t.id.to_uppercase(),
            id = t.id
        ));
    }

    let mut imports = vec![
        "java.util.*",
        "net.minecraft.core.registries.Registries",
        "net.minecraft.network.chat.Component",
        "net.minecraft.resources.ResourceKey",
        "net.minecraft.resources.ResourceLocation",
        "net.minecraft.sounds.SoundEvents",
        "net.minecraft.tags.BlockTags",
        "net.minecraft.tags.TagKey",
        "net.minecraft.util.valueproviders.UniformInt",
        "net.minecraft.world.food.FoodProperties",
        "net.minecraft.world.item.*",
        "net.minecraft.world.item.crafting.Ingredient",
        "net.minecraft.world.level.block.*",
        "net.minecraft.world.level.block.state.BlockBehaviour",
        "net.minecraft.world.level.block.state.properties.BlockSetType",
        "net.minecraft.world.level.material.MapColor",
        "net.neoforged.bus.api.IEventBus",
        "net.neoforged.neoforge.registries.DeferredBlock",
        "net.neoforged.neoforge.registries.DeferredHolder",
        "net.neoforged.neoforge.registries.DeferredItem",
        "net.neoforged.neoforge.registries.DeferredRegister",
    ];
    if api.materials_v2 {
        imports.push("net.minecraft.world.item.equipment.*");
    } else {
        imports.push("net.minecraft.Util");
        imports.push("net.neoforged.neoforge.common.SimpleTier");
    }
    if !c.mobs.is_empty() {
        imports.extend([
            "net.minecraft.server.level.ServerLevel",
            "net.minecraft.world.entity.*",
            "net.minecraft.world.entity.ai.attributes.Attributes",
            "net.minecraft.world.entity.animal.*",
            "net.minecraft.world.entity.monster.*",
            "net.minecraft.world.level.Level",
            "net.minecraft.world.level.levelgen.Heightmap",
            "net.neoforged.neoforge.event.entity.EntityAttributeCreationEvent",
            "net.neoforged.neoforge.event.entity.RegisterSpawnPlacementsEvent",
        ]);
        if !api.materials_v2 {
            imports.push("net.neoforged.neoforge.common.DeferredSpawnEggItem");
        }
    }
    let (extra_fields, extra_imports, extra_calls, extra_methods) = generate_extras(p, c, &api);
    let plugin_calls: String = crate::plugins::plugin_inits(&used_plugins(c), &p.package, "common").iter().map(|f| format!("        {f}(modEventBus);\n")).collect();
    for i in extra_imports {
        if !imports.contains(&i) {
            imports.push(i);
        }
    }
    let imports: String = imports.iter().map(|i| format!("import {i};\n")).collect();
    let (mob_reg_field, mob_reg_call, mob_methods) = if c.mobs.is_empty() {
        (String::new(), String::new(), String::new())
    } else {
        (
            "    public static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(Registries.ENTITY_TYPE, MODID);\n".to_string(),
            "        ENTITIES.register(modEventBus);\n        modEventBus.addListener(AnvilContent::registerAttributes);\n        modEventBus.addListener(AnvilContent::registerSpawnPlacements);\n".to_string(),
            format!(
                "\n    private static void registerAttributes(EntityAttributeCreationEvent event) {{\n{attr_lines}    }}\n\n    private static void registerSpawnPlacements(RegisterSpawnPlacementsEvent event) {{\n{spawn_lines}    }}\n\n{mob_classes}"
            ),
        )
    };
    let (armor_reg_field, armor_reg_call) = if api.materials_v2 {
        (String::new(), String::new())
    } else {
        (
            "    public static final DeferredRegister<ArmorMaterial> ARMOR_MATERIALS = DeferredRegister.create(Registries.ARMOR_MATERIAL, MODID);\n".to_string(),
            "        ARMOR_MATERIALS.register(modEventBus);\n".to_string(),
        )
    };

    format!(
        r#"// =============================================================================
// AUTOMATISCH ERZEUGT von Anvil Studio – Änderungen in dieser Datei werden beim
// nächsten Speichern im Inhalte-Editor überschrieben. Eigenen Code bitte in
// andere Klassen schreiben.
// =============================================================================
package {pkg}.anvil;

{imports}
@SuppressWarnings("unused")
public final class AnvilContent {{
    public static final String MODID = "{modid}";

    public static final DeferredRegister.Blocks BLOCKS = DeferredRegister.createBlocks(MODID);
    public static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MODID);
    public static final DeferredRegister<CreativeModeTab> TABS = DeferredRegister.create(Registries.CREATIVE_MODE_TAB, MODID);
{armor_reg_field}{mob_reg_field}
{fields}{extra_fields}{tab_def}    private AnvilContent() {{}}

    /** Wird aus der Hauptklasse der Mod aufgerufen. */
    public static void register(IEventBus modEventBus) {{
{armor_reg_call}        BLOCKS.register(modEventBus);
        ITEMS.register(modEventBus);
        TABS.register(modEventBus);
        AnvilDevReload.init();
{mob_reg_call}{extra_calls}{plugin_calls}    }}
{mob_methods}{extra_methods}}}
"#,
        pkg = p.package
    )
}

/// Trägt `AnvilContent.register(...)` einmalig in den Konstruktor der Hauptklasse ein.
/// Rückgabe: "ok" (schon da), "added" oder eine Anleitung für den Fall, dass es nicht klappt.
fn ensure_registration(p: &Project) -> Result<String, String> {
    let java_root = root(p).join("src/main/java");
    let call = format!("{}.anvil.AnvilContent.register", p.package);
    let files: Vec<PathBuf> = walkdir::WalkDir::new(&java_root)
        .into_iter()
        .flatten()
        .filter(|e| e.path().extension().map(|x| x == "java").unwrap_or(false))
        .map(|e| e.into_path())
        .collect();
    for f in &files {
        if std::fs::read_to_string(f).map(|t| t.contains("AnvilContent.register(")).unwrap_or(false) {
            return Ok("ok".into());
        }
    }
    let ctor = regex::Regex::new(r"public\s+(\w+)\s*\(([^)]*\bIEventBus\s+(\w+)[^)]*)\)\s*\{").unwrap();
    for f in &files {
        let Ok(text) = std::fs::read_to_string(f) else { continue };
        if !text.contains("@Mod(") || text.contains("Dist.CLIENT") {
            continue;
        }
        if let Some(cap) = ctor.captures(&text) {
            let whole = cap.get(0).unwrap();
            let bus = cap.get(3).unwrap().as_str();
            let insert = format!("\n        // Anvil Studio: Blöcke & Items aus dem Inhalte-Editor\n        {call}({bus});\n");
            let new_text = format!("{}{}{}", &text[..whole.end()], insert, &text[whole.end()..]);
            std::fs::write(f, new_text).map_err(err)?;
            return Ok("added".into());
        }
    }
    Ok(format!(
        "Die Hauptklasse wurde nicht gefunden. Füge im Konstruktor deiner @Mod-Klasse diese Zeile ein: {call}(modEventBus);"
    ))
}

// ---- Assets & Daten ------------------------------------------------------------

fn texture_path(p: &Project, kind: &str, id: &str) -> PathBuf {
    let assets = root(p).join(format!("src/main/resources/assets/{}", p.mod_id));
    let modern = mc_at_least(&p.mc_version, (1, 21, 2));
    match kind {
        // Getragene Rüstung: id = Material
        "armor" if modern => assets.join(format!("textures/entity/equipment/humanoid/{id}.png")),
        "armor_legs" if modern => assets.join(format!("textures/entity/equipment/humanoid_leggings/{id}.png")),
        "armor" => assets.join(format!("textures/models/armor/{id}_layer_1.png")),
        "armor_legs" => assets.join(format!("textures/models/armor/{id}_layer_2.png")),
        _ => assets.join(format!("textures/{kind}/{id}.png")),
    }
}

fn ensure_texture(p: &Project, kind: &str, id: &str) -> Result<(), String> {
    let path = texture_path(p, kind, id);
    if !path.exists() {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(err)?;
        }
        let bytes = base64::engine::general_purpose::STANDARD.decode(PLACEHOLDER_PNG).map_err(err)?;
        std::fs::write(&path, bytes).map_err(err)?;
    }
    Ok(())
}

fn recipe_json(p: &Project, id: &str, r: &Recipe) -> Value {
    let modern = mc_at_least(&p.mc_version, (1, 21, 2));
    let ingredient = |s: &str| -> Value {
        if modern {
            json!(s)
        } else if let Some(tag) = s.strip_prefix('#') {
            json!({ "tag": tag })
        } else {
            json!({ "item": s })
        }
    };
    let result = json!({ "id": format!("{}:{id}", p.mod_id), "count": r.count.clamp(1, 64) });
    let grid: Vec<String> = (0..9).map(|i| r.grid.get(i).map(|s| s.trim().to_string()).unwrap_or_default()).collect();
    let first = grid.iter().find(|g| !g.is_empty()).cloned().unwrap_or_default();
    if r.kind == "stonecutting" {
        return json!({ "type": "minecraft:stonecutting", "ingredient": ingredient(&first), "result": result });
    }
    if r.kind == "smithing" {
        let item = |i: usize| ingredient(&grid[i]);
        return json!({
            "type": "minecraft:smithing_transform",
            "template": item(0),
            "base": item(1),
            "addition": item(2),
            "result": { "id": format!("{}:{id}", p.mod_id), "count": r.count.clamp(1, 64) }
        });
    }
    if matches!(r.kind.as_str(), "smelting" | "blasting" | "smoking" | "campfire") {
        let input = first;
        let (kind, factor) = match r.kind.as_str() {
            "blasting" => ("minecraft:blasting", 1),
            "smoking" => ("minecraft:smoking", 1),
            "campfire" => ("minecraft:campfire_cooking", 3),
            _ => ("minecraft:smelting", 1),
        };
        let _ = factor;
        return json!({
            "type": kind,
            "category": "misc",
            "ingredient": ingredient(&input),
            "result": { "id": format!("{}:{id}", p.mod_id) },
            "experience": (r.experience.max(0.0) * 100.0).round() / 100.0,
            "cookingtime": r.cooking_time.clamp(1, 32000)
        });
    }
    if !r.shaped {
        let ingredients: Vec<Value> = grid.iter().filter(|g| !g.is_empty()).map(|g| ingredient(g)).collect();
        return json!({ "type": "minecraft:crafting_shapeless", "category": "misc", "ingredients": ingredients, "result": result });
    }
    // Leere Zeilen/Spalten am Rand entfernen, damit das Rezept überall im Raster passt
    let rows: Vec<usize> = (0..3).filter(|r| (0..3).any(|c| !grid[r * 3 + c].is_empty())).collect();
    let cols: Vec<usize> = (0..3).filter(|c| (0..3).any(|r| !grid[r * 3 + c].is_empty())).collect();
    let (r0, r1) = (*rows.first().unwrap_or(&0), *rows.last().unwrap_or(&0));
    let (c0, c1) = (*cols.first().unwrap_or(&0), *cols.last().unwrap_or(&0));
    let mut keys: Vec<String> = vec![];
    let mut pattern = vec![];
    for row in r0..=r1 {
        let mut line = String::new();
        for col in c0..=c1 {
            let cell = &grid[row * 3 + col];
            if cell.is_empty() {
                line.push(' ');
            } else {
                let idx = keys.iter().position(|k| k == cell).unwrap_or_else(|| {
                    keys.push(cell.clone());
                    keys.len() - 1
                });
                line.push((b'A' + idx as u8) as char);
            }
        }
        pattern.push(line);
    }
    let mut key = Map::new();
    for (i, k) in keys.iter().enumerate() {
        key.insert(((b'A' + i as u8) as char).to_string(), ingredient(k));
    }
    json!({ "type": "minecraft:crafting_shaped", "category": "misc", "pattern": pattern, "key": key, "result": result })
}

/// Übersetzungen zusammenführen: eigene Schlüssel setzen, gelöschte entfernen, Fremdes behalten.
fn merge_lang(file: &Path, set: &[(String, String)], remove: &[String]) -> Result<(), String> {
    let mut map = read_json(file).and_then(|v| v.as_object().cloned()).unwrap_or_default();
    for k in remove {
        map.remove(k);
    }
    for (k, v) in set {
        if !v.trim().is_empty() {
            map.insert(k.clone(), json!(v.trim()));
        }
    }
    write_json(file, &Value::Object(map))
}

fn merge_tag(file: &Path, ours: &[String], all_ours: &[String]) -> Result<(), String> {
    let existing = read_json(file);
    let mut values: Vec<Value> = existing
        .as_ref()
        .and_then(|v| v["values"].as_array().cloned())
        .unwrap_or_default()
        .into_iter()
        .filter(|v| !v.as_str().map(|s| all_ours.iter().any(|o| o == s)).unwrap_or(false))
        .collect();
    values.extend(ours.iter().map(|s| json!(s)));
    if values.is_empty() {
        if file.exists() {
            std::fs::remove_file(file).map_err(err)?;
        }
        return Ok(());
    }
    write_json(file, &json!({ "replace": false, "values": values }))
}

fn remove_if_exists(path: PathBuf) {
    let _ = std::fs::remove_file(path);
}

const MODEL_SUFFIXES: [&str; 11] = ["", "_inner", "_outer", "_top", "_post", "_side", "_side_tall", "_inventory", "_pressed", "_down", "_on"];

/// Weitere Sprachen für Mod-Namen: Kürzel → Minecraft-Sprachdatei
const EXTRA_LANGS: [(&str, &str); 6] = [("fr", "fr_fr"), ("es", "es_es"), ("pl", "pl_pl"), ("nl", "nl_nl"), ("tr", "tr_tr"), ("ru", "ru_ru")];

/// Namensmuster für Varianten in weiteren Sprachen ({n} = Name des Grundblocks)
/// Ein Text der Mod, den man übersetzen kann
#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct LangEntry {
    pub key: String,
    /// block | item | entity | egg | tab
    pub kind: String,
    /// Inhalt, zu dem der Text gehört ("block:ruby", "item:ruby", "mob:golem", "tab")
    pub owner: String,
    /// stairs, slab … bei Block-Varianten, sonst leer
    pub shape: String,
    pub de: String,
    pub en: String,
    /// Deutsch wirklich eingetragen (sonst ist `de` nur der englische Ersatz)
    pub de_set: bool,
    /// Namen aus dem alten Feld „Weitere Sprachen“ (Kurzcode → Name)
    #[serde(skip)]
    pub names: std::collections::BTreeMap<String, String>,
    /// Daraus erzeugte Texte je Sprachcode (fr_fr → „Escalier en …“)
    pub legacy: std::collections::BTreeMap<String, String>,
}

/// Alle Sprachschlüssel, die beim Erzeugen entstehen (Deutsch und Englisch)
pub fn lang_entries(p: &Project, c: &Content) -> Vec<LangEntry> {
    let modid = &p.mod_id;
    let name_of = |de: &str, en: &str, german: bool| -> String {
        let (a, b) = if german { (de, en) } else { (en, de) };
        if a.trim().is_empty() { b.trim().to_string() } else { a.trim().to_string() }
    };
    let mut out = vec![];
    let tab = if c.tab_name.trim().is_empty() { p.name.clone() } else { c.tab_name.trim().to_string() };
    out.push(LangEntry { key: format!("itemGroup.{modid}.anvil"), kind: "tab".into(), owner: "tab".into(), shape: String::new(), de: tab.clone(), en: tab, de_set: false, names: Default::default(), legacy: Default::default() });
    for t in c.tabs.iter().filter(|t| tab_id_ok(&t.id)) {
        let n = if t.name.trim().is_empty() { t.id.clone() } else { t.name.trim().to_string() };
        out.push(LangEntry { key: format!("itemGroup.{modid}.{}", t.id), kind: "tab".into(), owner: format!("tab:{}", t.id), shape: String::new(), de: n.clone(), en: n, de_set: false, names: Default::default(), legacy: Default::default() });
    }
    for v in all_variants(c) {
        let b = v.base;
        let (de, en) = (name_of(&b.name_de, &b.name_en, true), name_of(&b.name_de, &b.name_en, false));
        let (de, en) = match v.shape {
            "deepslate" => (format!("Tiefenschiefer-{de}"), format!("Deepslate {en}")),
            "stairs" => (format!("{de}-Treppe"), format!("{en} Stairs")),
            "slab" => (format!("{de}-Stufe"), format!("{en} Slab")),
            "wall" => (format!("{de}-Mauer"), format!("{en} Wall")),
            "fence" => (format!("{de}-Zaun"), format!("{en} Fence")),
            "button" => (format!("{de}-Knopf"), format!("{en} Button")),
            "pressure_plate" => (format!("{de}-Druckplatte"), format!("{en} Pressure Plate")),
            _ => (de, en),
        };
        out.push(LangEntry { key: format!("block.{modid}.{}", v.id), kind: "block".into(), owner: format!("block:{}", b.id), shape: if v.shape == "block" { String::new() } else { v.shape.to_string() }, de, en, de_set: !b.name_de.trim().is_empty(), names: b.names.clone(), legacy: Default::default() });
    }
    for i in &c.items {
        out.push(LangEntry { key: format!("item.{modid}.{}", i.id), kind: "item".into(), owner: format!("item:{}", i.id), shape: String::new(), de: name_of(&i.name_de, &i.name_en, true), en: name_of(&i.name_de, &i.name_en, false), de_set: !i.name_de.trim().is_empty(), names: i.names.clone(), legacy: Default::default() });
    }
    for m in &c.mobs {
        let (de, en) = (name_of(&m.name_de, &m.name_en, true), name_of(&m.name_de, &m.name_en, false));
        out.push(LangEntry { key: format!("entity.{modid}.{}", m.id), kind: "entity".into(), owner: format!("mob:{}", m.id), shape: String::new(), de: de.clone(), en: en.clone(), de_set: !m.name_de.trim().is_empty(), names: m.names.clone(), legacy: Default::default() });
        out.push(LangEntry { key: format!("item.{modid}.{}_spawn_egg", m.id), kind: "egg".into(), owner: format!("mob:{}", m.id), shape: "egg".into(), de: format!("{de}-Spawn-Ei"), en: format!("{en} Spawn Egg"), de_set: !m.name_de.trim().is_empty(), names: m.names.clone(), legacy: Default::default() });
    }
    for d in c.dimensions.iter().filter(|d| d.portal) {
        let (de, en) = (name_of(&d.name_de, &d.name_en, true), name_of(&d.name_de, &d.name_en, false));
        let (de, en) = (if de.is_empty() { d.id.clone() } else { de }, if en.is_empty() { d.id.clone() } else { en });
        out.push(LangEntry { key: format!("block.{modid}.{}", crate::portal::block_id(d)), kind: "block".into(), owner: format!("dimension:{}", d.id), shape: "portal".into(), de: format!("{de}-Portal"), en: format!("{en} Portal"), de_set: !d.name_de.trim().is_empty(), names: Default::default(), legacy: Default::default() });
    }
    for e in out.iter_mut() {
        for (short, name) in &e.names {
            if let (Some(full), n) = (full_code(short), name.trim()) {
                if !n.is_empty() {
                    let pat = variant_pattern(short, if e.shape.is_empty() { e.kind.as_str() } else { e.shape.as_str() });
                    e.legacy.insert(full.to_string(), pat.replace("{n}", n));
                }
            }
        }
    }
    out
}

/// Minecraft-Sprachcode zu den alten Kurzcodes (fr → fr_fr …)
fn full_code(short: &str) -> Option<&'static str> {
    EXTRA_LANGS.iter().find(|(s, _)| *s == short).map(|(_, f)| *f)
}

#[tauri::command]
pub fn content_lang_entries(app: AppHandle, project_id: String, content: Content) -> Result<Vec<LangEntry>, String> {
    let p = crate::projects::get(&app, &project_id)?;
    Ok(lang_entries(&p, &content))
}

/// Im Testspiel mit dem Strukturblock gespeicherte Strukturen
#[tauri::command]
pub fn structures_scan(app: AppHandle, project_id: String) -> Result<Vec<crate::structures::FoundStructure>, String> {
    let p = crate::projects::get(&app, &project_id)?;
    Ok(crate::structures::scan(&root(&p)))
}

/// Schon ins Projekt übernommene Strukturvorlagen
#[tauri::command]
pub fn structures_imported(app: AppHandle, project_id: String) -> Result<Vec<crate::structures::FoundStructure>, String> {
    let p = crate::projects::get(&app, &project_id)?;
    Ok(crate::structures::imported(&root(&p), &p.mod_id))
}

/// Eine gefundene Struktur ins Projekt kopieren (nur aus dem Testspiel des Projekts)
#[tauri::command]
pub fn structure_import(app: AppHandle, project_id: String, file: String, name: String) -> Result<crate::structures::StructInfo, String> {
    let p = crate::projects::get(&app, &project_id)?;
    let r = root(&p);
    let src = std::path::PathBuf::from(&file);
    let saves = r.join("run").join("saves");
    let ok = src.canonicalize().ok().zip(saves.canonicalize().ok()).is_some_and(|(a, b)| a.starts_with(b)) && src.extension().and_then(|x| x.to_str()) == Some("nbt");
    if !ok {
        return Err("Nur Strukturen aus dem Testspiel dieses Projekts können übernommen werden.".into());
    }
    crate::structures::import(&r, &p.mod_id, &src, &name)
}

/// Übersetzungen als JSON-Datei speichern (nur .json, vom Nutzer gewählter Pfad)
#[tauri::command]
pub fn lang_export(path: String, data: Value) -> Result<(), String> {
    if !path.to_lowercase().ends_with(".json") {
        return Err("Bitte eine .json-Datei wählen.".into());
    }
    std::fs::write(&path, serde_json::to_string_pretty(&data).map_err(err)?).map_err(err)
}

/// Übersetzungen aus einer JSON-Datei lesen
#[tauri::command]
pub fn lang_import(path: String) -> Result<Value, String> {
    if !path.to_lowercase().ends_with(".json") {
        return Err("Bitte eine .json-Datei wählen.".into());
    }
    let text = std::fs::read_to_string(&path).map_err(err)?;
    serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| format!("Die Datei ist kein gültiges JSON: {e}"))
}

fn variant_pattern(lang: &str, shape: &str) -> &'static str {
    match (lang, shape) {
        ("fr", "deepslate") => "{n} des abîmes",
        ("fr", "stairs") => "Escalier en {n}",
        ("fr", "slab") => "Dalle en {n}",
        ("fr", "wall") => "Muret en {n}",
        ("fr", "fence") => "Barrière en {n}",
        ("fr", "button") => "Bouton en {n}",
        ("fr", "pressure_plate") => "Plaque de pression en {n}",
        ("fr", "egg") => "Œuf d'apparition de {n}",
        ("es", "deepslate") => "{n} de pizarra profunda",
        ("es", "stairs") => "Escaleras de {n}",
        ("es", "slab") => "Losa de {n}",
        ("es", "wall") => "Muro de {n}",
        ("es", "fence") => "Valla de {n}",
        ("es", "button") => "Botón de {n}",
        ("es", "pressure_plate") => "Placa de presión de {n}",
        ("es", "egg") => "Huevo generador de {n}",
        ("pl", "deepslate") => "{n} (łupek)",
        ("pl", "stairs") => "{n} – schody",
        ("pl", "slab") => "{n} – płyta",
        ("pl", "wall") => "{n} – murek",
        ("pl", "fence") => "{n} – płot",
        ("pl", "button") => "{n} – przycisk",
        ("pl", "pressure_plate") => "{n} – płyta naciskowa",
        ("pl", "egg") => "{n} – jajo spawnu",
        ("nl", "deepslate") => "Diepleisteen-{n}",
        ("nl", "stairs") => "{n} – trap",
        ("nl", "slab") => "{n} – plaat",
        ("nl", "wall") => "{n} – muur",
        ("nl", "fence") => "{n} – hek",
        ("nl", "button") => "{n} – knop",
        ("nl", "pressure_plate") => "{n} – drukplaat",
        ("nl", "egg") => "{n} – spawn-ei",
        ("tr", "deepslate") => "Derin Kayrak {n}",
        ("tr", "stairs") => "{n} Merdiven",
        ("tr", "slab") => "{n} Basamak",
        ("tr", "wall") => "{n} Duvar",
        ("tr", "fence") => "{n} Çit",
        ("tr", "button") => "{n} Düğme",
        ("tr", "pressure_plate") => "{n} Baskı Plakası",
        ("tr", "egg") => "{n} Çağırma Yumurtası",
        ("ru", "deepslate") => "{n} (глубинный сланец)",
        ("ru", "stairs") => "{n}: ступеньки",
        ("ru", "slab") => "{n}: плита",
        ("ru", "wall") => "{n}: ограда",
        ("ru", "fence") => "{n}: забор",
        ("ru", "button") => "{n}: кнопка",
        ("ru", "pressure_plate") => "{n}: нажимная плита",
        ("ru", "egg") => "Яйцо призыва: {n}",
        _ => "{n}",
    }
}

fn ingredient_json(p: &Project, s: &str) -> Value {
    if mc_at_least(&p.mc_version, (1, 21, 2)) {
        json!(s)
    } else if let Some(tag) = s.strip_prefix('#') {
        json!({ "tag": tag })
    } else {
        json!({ "item": s })
    }
}

fn shaped_json(p: &Project, result: &str, pattern: &[&str], keys: &[(&str, &str)], count: u32) -> Value {
    let mut key = Map::new();
    for (k, v) in keys {
        key.insert(k.to_string(), ingredient_json(p, v));
    }
    json!({ "type": "minecraft:crafting_shaped", "category": "building", "pattern": pattern, "key": key, "result": { "id": result, "count": count } })
}

fn loot_self(name: &str) -> Value {
    json!({
        "type": "minecraft:block",
        "pools": [{
            "rolls": 1,
            "entries": [{ "type": "minecraft:item", "name": name }],
            "conditions": [{ "condition": "minecraft:survives_explosion" }]
        }]
    })
}

fn loot_slab(name: &str) -> Value {
    json!({
        "type": "minecraft:block",
        "pools": [{
            "rolls": 1,
            "entries": [{
                "type": "minecraft:item",
                "name": name,
                "functions": [
                    { "function": "minecraft:set_count", "count": 2, "add": false,
                      "conditions": [{ "condition": "minecraft:block_state_property", "block": name, "properties": { "type": "double" } }] },
                    { "function": "minecraft:explosion_decay" }
                ]
            }]
        }]
    })
}

fn loot_ore(name: &str, ore: &OreDef) -> Value {
    if ore.drop.trim().is_empty() {
        return loot_self(name);
    }
    let (min, max) = (ore.drop_min.clamp(1, 64), ore.drop_max.clamp(1, 64).max(ore.drop_min.clamp(1, 64)));
    let mut functions = vec![];
    if min != 1 || max != 1 {
        functions.push(json!({ "function": "minecraft:set_count", "count": { "type": "minecraft:uniform", "min": min, "max": max }, "add": false }));
    }
    functions.push(json!({ "function": "minecraft:apply_bonus", "enchantment": "minecraft:fortune", "formula": "minecraft:ore_drops" }));
    functions.push(json!({ "function": "minecraft:explosion_decay" }));
    json!({
        "type": "minecraft:block",
        "pools": [{
            "rolls": 1,
            "bonus_rolls": 0,
            "entries": [{
                "type": "minecraft:alternatives",
                "children": [
                    {
                        "type": "minecraft:item",
                        "name": name,
                        "conditions": [{
                            "condition": "minecraft:match_tool",
                            "predicate": { "predicates": { "minecraft:enchantments": [{ "enchantments": "minecraft:silk_touch", "levels": { "min": 1 } }] } }
                        }]
                    },
                    { "type": "minecraft:item", "name": ore.drop.trim(), "functions": functions }
                ]
            }]
        }]
    })
}

fn rotated(model: &str, x: u32, y: u32) -> Value {
    let mut v = json!({ "model": model });
    if x != 0 {
        v["x"] = json!(x);
    }
    if y != 0 {
        v["y"] = json!(y);
    }
    if x != 0 || y != 0 {
        v["uvlock"] = json!(true);
    }
    v
}

fn stairs_blockstate(m: &str) -> Value {
    let mut variants = Map::new();
    for (facing, base) in [("east", 0), ("south", 90), ("west", 180), ("north", 270)] {
        for half in ["bottom", "top"] {
            for shape in ["straight", "inner_left", "inner_right", "outer_left", "outer_right"] {
                let model = match shape {
                    "straight" => m.to_string(),
                    s if s.starts_with("inner") => format!("{m}_inner"),
                    _ => format!("{m}_outer"),
                };
                let left = shape.ends_with("left");
                let right = shape.ends_with("right");
                let mut y = base;
                if half == "bottom" && left {
                    y += 270;
                }
                if half == "top" && right {
                    y += 90;
                }
                let x = if half == "top" { 180 } else { 0 };
                variants.insert(format!("facing={facing},half={half},shape={shape}"), rotated(&model, x, y % 360));
            }
        }
    }
    json!({ "variants": variants })
}

fn sides_multipart(post: Value, side: &str, values: &[(&str, &str)]) -> Value {
    let mut parts = vec![post];
    for (value, model) in values {
        for (dir, y) in [("north", 0), ("east", 90), ("south", 180), ("west", 270)] {
            let model = if model.is_empty() { side.to_string() } else { model.to_string() };
            parts.push(json!({ "when": { dir: value }, "apply": rotated(&model, 0, y) }));
        }
    }
    json!({ "multipart": parts })
}

/// Minimale PNG-Datei (RGBA) – für Platzhalter-Texturen.
pub fn png_rgba_pub(w: u32, h: u32, pixel: impl Fn(u32, u32) -> [u8; 4]) -> Vec<u8> {
    png_rgba(w, h, pixel)
}

fn png_rgba(w: u32, h: u32, pixel: impl Fn(u32, u32) -> [u8; 4]) -> Vec<u8> {
    use std::io::Write;
    fn crc32(data: &[u8]) -> u32 {
        let mut c = 0xffff_ffffu32;
        for &b in data {
            c ^= b as u32;
            for _ in 0..8 {
                c = if c & 1 != 0 { 0xedb8_8320 ^ (c >> 1) } else { c >> 1 };
            }
        }
        !c
    }
    fn chunk(out: &mut Vec<u8>, kind: &[u8], data: &[u8]) {
        out.extend((data.len() as u32).to_be_bytes());
        let mut c = kind.to_vec();
        c.extend(data);
        out.extend(&c);
        out.extend(crc32(&c).to_be_bytes());
    }
    let mut raw = vec![];
    for y in 0..h {
        raw.push(0u8);
        for x in 0..w {
            raw.extend(pixel(x, y));
        }
    }
    let mut z = flate2::write::ZlibEncoder::new(vec![], flate2::Compression::default());
    let _ = z.write_all(&raw);
    let idat = z.finish().unwrap_or_default();
    let mut out = vec![0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];
    let mut ihdr = vec![];
    ihdr.extend(w.to_be_bytes());
    ihdr.extend(h.to_be_bytes());
    ihdr.extend([8, 6, 0, 0, 0]);
    chunk(&mut out, b"IHDR", &ihdr);
    chunk(&mut out, b"IDAT", &idat);
    chunk(&mut out, b"IEND", &[]);
    out
}

/// Platzhalter für die getragene Rüstung (einfarbig, Farbe aus dem Materialnamen).
#[cfg(test)]
pub fn test_png() -> Vec<u8> {
    png_rgba(16, 16, |_, _| [200, 40, 40, 255])
}

fn armor_placeholder(mat: &str) -> Vec<u8> {
    let h = mat.bytes().fold(7u32, |a, b| a.wrapping_mul(31).wrapping_add(b as u32));
    let base = [80 + (h % 140) as u8, 80 + ((h >> 8) % 140) as u8, 80 + ((h >> 16) % 140) as u8];
    png_rgba(64, 32, |x, y| {
        let shade = if (x + y) % 2 == 0 { 0 } else { 18 };
        [base[0].saturating_sub(shade), base[1].saturating_sub(shade), base[2].saturating_sub(shade), 255]
    })
}

fn write_if_missing(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if path.exists() {
        return Ok(());
    }
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(err)?;
    }
    std::fs::write(path, bytes).map_err(err)
}

fn validate_extra(c: &Content) -> Result<(), String> {
    let mut seen = std::collections::HashSet::new();
    for v in all_variants(c) {
        if !seen.insert(v.id.clone()) {
            return Err(format!("Die ID „{}“ entsteht doppelt (z. B. durch eine Form oder Tiefenschiefer-Variante).", v.id));
        }
    }
    for i in &c.items {
        if seen.contains(&i.id) {
            return Err(format!("Die ID „{}“ ist doppelt vergeben.", i.id));
        }
        if matches!(i.kind.as_str(), "tool" | "armor") && !i.repair_item.trim().is_empty() && !valid_ref(i.repair_item.trim()) {
            return Err(format!("Reparatur-Item von „{}“ ist keine gültige ID.", i.id));
        }
        if i.kind == "armor" && !valid_id(&i.armor_material) {
            return Err(format!("„{}“: Bitte ein Rüstungsmaterial angeben (z. B. ruby).", i.id));
        }
    }
    let item_ids: std::collections::HashSet<&String> = c.items.iter().map(|i| &i.id).collect();
    for m in &c.mobs {
        if !valid_id(&m.id) {
            return Err(format!("„{}“ ist keine gültige ID (Kleinbuchstaben, Ziffern, _; mit Buchstaben beginnen).", m.id));
        }
        if seen.contains(&m.id) || item_ids.contains(&m.id) || c.mobs.iter().filter(|x| x.id == m.id).count() > 1 {
            return Err(format!("Die ID „{}“ ist doppelt vergeben.", m.id));
        }
        let egg = format!("{}_spawn_egg", m.id);
        if seen.contains(&egg) || item_ids.contains(&egg) {
            return Err(format!("Die ID „{egg}“ (Spawn-Ei) ist schon vergeben.", ));
        }
        if !m.drop.trim().is_empty() && !valid_ref(m.drop.trim()) {
            return Err(format!("Kreatur „{}“: „{}“ ist keine gültige Item-ID.", m.id, m.drop));
        }
    }
    for b in &c.blocks {
        if b.ore.enabled && !b.ore.drop.trim().is_empty() && !valid_ref(b.ore.drop.trim()) {
            return Err(format!("Erz „{}“: „{}“ ist keine gültige Item-ID.", b.id, b.ore.drop));
        }
    }
    Ok(())
}

/// Erzeugt alle Dateien aus dem Inhalte-Modell.
/// Erzeugt alles – auf einem eigenen Thread mit großem Stack (der Java-Generator ist groß)
pub fn generate(p: &Project, c: &mut Content) -> Result<String, String> {
    std::thread::scope(|s| {
        std::thread::Builder::new()
            .name("anvil-generate".into())
            .stack_size(64 * 1024 * 1024)
            .spawn_scoped(s, || generate_inner(p, c))
            .map_err(|e| e.to_string())?
            .join()
            .map_err(|_| "Fehler beim Erzeugen (Absturz im Generator)".to_string())?
    })
}

fn generate_inner(p: &Project, c: &mut Content) -> Result<String, String> {
    validate(c)?;
    validate_extra(c)?;
    let modid = &p.mod_id;
    let api = api(p);
    let res = root(p).join("src/main/resources");
    let assets = res.join("assets").join(modid);
    let data = res.join("data").join(modid);
    let client_items = mc_at_least(&p.mc_version, (1, 21, 4));

    // Java
    let java = root(p).join("src/main/java").join(p.package.replace('.', "/")).join("anvil").join("AnvilContent.java");
    if let Some(parent) = java.parent() {
        std::fs::create_dir_all(parent).map_err(err)?;
    }
    let java_code = generate_java(p, c);
    let java_changed = std::fs::read_to_string(&java).map(|old| old != java_code).unwrap_or(true);
    std::fs::write(&java, java_code).map_err(err)?;
    write_dev_reload(p, &java)?;
    let client_java = java.with_file_name("AnvilClient.java");
    if c.mobs.is_empty() && !c.guis.iter().any(crate::gui::valid) && crate::plugins::plugin_inits(&used_plugins(c), &p.package, "client").is_empty() {
        remove_if_exists(client_java);
    } else {
        std::fs::write(&client_java, generate_client_java(p, c)).map_err(err)?;
    }
    let registration = ensure_registration(p)?;

    let variants = all_variants(c);
    let block_ids: Vec<String> = variants.iter().map(|v| v.id.clone()).collect();
    let item_ids: Vec<String> = c.items.iter().map(|i| i.id.clone()).collect();

    // Gelöschte Einträge aufräumen (Texturen bleiben als Sicherung liegen)
    let mut removed_keys = vec![];
    for id in c.generated_blocks.iter().filter(|id| !block_ids.contains(id)) {
        remove_if_exists(assets.join(format!("blockstates/{id}.json")));
        for suf in MODEL_SUFFIXES {
            remove_if_exists(assets.join(format!("models/block/{id}{suf}.json")));
        }
        remove_if_exists(assets.join(format!("models/item/{id}.json")));
        remove_if_exists(assets.join(format!("items/{id}.json")));
        remove_if_exists(data.join(format!("loot_table/blocks/{id}.json")));
        remove_if_exists(data.join(format!("recipe/{id}.json")));
        removed_keys.push(format!("block.{modid}.{id}"));
    }
    for id in c.generated_items.iter().filter(|id| !item_ids.contains(id)) {
        remove_if_exists(assets.join(format!("models/item/{id}.json")));
        remove_if_exists(assets.join(format!("items/{id}.json")));
        remove_if_exists(data.join(format!("recipe/{id}.json")));
        removed_keys.push(format!("item.{modid}.{id}"));
    }
    // Weltgenerierung von Blöcken, die kein Erz (mehr) sind
    for id in c.generated_blocks.iter().chain(block_ids.iter()) {
        if !c.blocks.iter().any(|b| &b.id == id && b.ore.enabled) {
            remove_if_exists(data.join(format!("worldgen/configured_feature/{id}.json")));
            remove_if_exists(data.join(format!("worldgen/placed_feature/{id}.json")));
            remove_if_exists(data.join(format!("neoforge/biome_modifier/{id}.json")));
        }
    }

    // Textur-Bibliothek in den Mod kopieren
    let lib_ids = crate::textures::write_assets(&root(p), &assets)?;

    for v in &variants {
        let b = v.base;
        let id = &v.id;
        let full = format!("{modid}:{id}");
        let m = format!("{modid}:block/{id}");
        let tex = if v.shape == "deepslate" { format!("{modid}:block/{id}") } else { format!("{modid}:block/{}", b.id) };
        let base_model = format!("{modid}:block/{}", b.id);
        // Seiten aus der Textur-Bibliothek (nicht beim Tiefenschiefer-Erz)
        let ft = if v.shape == "deepslate" { std::array::from_fn(|_| tex.clone()) } else { face_textures(b, &tex, modid, &lib_ids) };
        let [up, down, north, south, east, west] = ft.clone();
        let side = north.clone();
        let tex_for = |k: &str| -> String {
            match k {
                "top" | "up" | "end" => up.clone(),
                "bottom" | "down" => down.clone(),
                "north" => north.clone(),
                "south" => south.clone(),
                "east" => east.clone(),
                "west" => west.clone(),
                "all" => up.clone(),
                _ => side.clone(),
            }
        };
        let model = |parent: &str, keys: &[&str]| -> Value {
            let mut t = Map::new();
            for k in keys {
                t.insert(k.to_string(), json!(tex_for(k)));
            }
            let mut v = json!({ "parent": parent, "textures": t });
            if b.material == "glass" {
                v["render_type"] = json!("minecraft:cutout");
            }
            v
        };
        let mb = |suf: &str| assets.join(format!("models/block/{id}{suf}.json"));
        let item_model: String;
        match v.shape {
            "stairs" => {
                write_json(&assets.join(format!("blockstates/{id}.json")), &stairs_blockstate(&m))?;
                write_json(&mb(""), &model("minecraft:block/stairs", &["bottom", "top", "side"]))?;
                write_json(&mb("_inner"), &model("minecraft:block/inner_stairs", &["bottom", "top", "side"]))?;
                write_json(&mb("_outer"), &model("minecraft:block/outer_stairs", &["bottom", "top", "side"]))?;
                item_model = m.clone();
            }
            "slab" => {
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &json!({ "variants": {
                        "type=bottom": { "model": m },
                        "type=top": { "model": format!("{m}_top") },
                        "type=double": { "model": base_model }
                    } }),
                )?;
                write_json(&mb(""), &model("minecraft:block/slab", &["bottom", "top", "side"]))?;
                write_json(&mb("_top"), &model("minecraft:block/slab_top", &["bottom", "top", "side"]))?;
                item_model = m.clone();
            }
            "wall" => {
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &sides_multipart(json!({ "when": { "up": "true" }, "apply": { "model": format!("{m}_post") } }), &format!("{m}_side"), &[("low", ""), ("tall", &format!("{m}_side_tall"))]),
                )?;
                write_json(&mb("_post"), &model("minecraft:block/template_wall_post", &["wall"]))?;
                write_json(&mb("_side"), &model("minecraft:block/template_wall_side", &["wall"]))?;
                write_json(&mb("_side_tall"), &model("minecraft:block/template_wall_side_tall", &["wall"]))?;
                write_json(&mb("_inventory"), &model("minecraft:block/wall_inventory", &["wall"]))?;
                item_model = format!("{m}_inventory");
            }
            "fence" => {
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &sides_multipart(json!({ "apply": { "model": format!("{m}_post") } }), &format!("{m}_side"), &[("true", "")]),
                )?;
                write_json(&mb("_post"), &model("minecraft:block/fence_post", &["texture"]))?;
                write_json(&mb("_side"), &model("minecraft:block/fence_side", &["texture"]))?;
                write_json(&mb("_inventory"), &model("minecraft:block/fence_inventory", &["texture"]))?;
                item_model = format!("{m}_inventory");
            }
            "button" => {
                let mut variants = Map::new();
                for (face, x) in [("floor", 0), ("wall", 90), ("ceiling", 180)] {
                    for (facing, y) in [("east", 90), ("north", 0), ("south", 180), ("west", 270)] {
                        let y = if face == "ceiling" { (y + 180) % 360 } else { y };
                        for powered in [false, true] {
                            let model_id = if powered { format!("{m}_pressed") } else { m.clone() };
                            let mut v = json!({ "model": model_id });
                            if x != 0 {
                                v["x"] = json!(x);
                            }
                            if y != 0 {
                                v["y"] = json!(y);
                            }
                            if face == "wall" {
                                v["uvlock"] = json!(true);
                            }
                            variants.insert(format!("face={face},facing={facing},powered={powered}"), v);
                        }
                    }
                }
                write_json(&assets.join(format!("blockstates/{id}.json")), &json!({ "variants": variants }))?;
                write_json(&mb(""), &model("minecraft:block/button", &["texture"]))?;
                write_json(&mb("_pressed"), &model("minecraft:block/button_pressed", &["texture"]))?;
                write_json(&mb("_inventory"), &model("minecraft:block/button_inventory", &["texture"]))?;
                item_model = format!("{m}_inventory");
            }
            "pressure_plate" => {
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &json!({ "variants": { "powered=false": { "model": m }, "powered=true": { "model": format!("{m}_down") } } }),
                )?;
                write_json(&mb(""), &model("minecraft:block/pressure_plate_up", &["texture"]))?;
                write_json(&mb("_down"), &model("minecraft:block/pressure_plate_down", &["texture"]))?;
                item_model = m.clone();
            }
            "block" if crate::abilities::is_custom(b) => {
                if crate::abilities::has(b, "connect") {
                    let (core, side, inv) = crate::energy::cable_models(&ft[2]);
                    write_json(&mb("_core"), &core)?;
                    write_json(&mb("_side"), &side)?;
                    write_json(&mb("_inventory"), &inv)?;
                    item_model = format!("{m}_inventory");
                } else {
                    let own_blocks: Vec<String> = c.blocks.iter().map(|x| x.id.clone()).collect();
                    let base = if has_cuboids(b) { cuboid_model(b, &tex, modid, &own_blocks) } else { cube(&model, &ft) };
                    write_json(&mb(""), &base)?;
                    if crate::abilities::has(b, "active") {
                        // Textur für „an“: <id>_on.png, sonst die normale
                        let on = if texture_path(p, "block", &format!("{}_on", b.id)).exists() { Some(format!("{modid}:block/{}_on", b.id)) } else { None };
                        let on_model = match &on {
                            Some(t) if has_cuboids(b) => cuboid_model(b, t, modid, &own_blocks),
                            Some(t) => json!({ "parent": "minecraft:block/cube_all", "textures": { "all": t } }),
                            None => base.clone(),
                        };
                        write_json(&mb("_on"), &on_model)?;
                    }
                    item_model = m.clone();
                }
                write_json(&assets.join(format!("blockstates/{id}.json")), &crate::abilities::blockstate(b, &m))?;
            }
            "block" if b.kind == "lamp" => {
                // Leuchtende Textur: <id>_on.png, sonst die normale
                let on_tex = if texture_path(p, "block", &format!("{}_on", b.id)).exists() { format!("{modid}:block/{}_on", b.id) } else { tex.clone() };
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &json!({ "variants": { "lit=false": { "model": m }, "lit=true": { "model": format!("{m}_on") } } }),
                )?;
                write_json(&mb(""), &cube(&model, &ft))?;
                write_json(&mb("_on"), &json!({ "parent": "minecraft:block/cube_all", "textures": { "all": on_tex } }))?;
                item_model = m.clone();
            }
            "block" if is_model(b) => {
                let blockstate = if b.rotate {
                    json!({ "variants": {
                        "facing=north": { "model": m },
                        "facing=east": { "model": m, "y": 90 },
                        "facing=south": { "model": m, "y": 180 },
                        "facing=west": { "model": m, "y": 270 }
                    } })
                } else {
                    json!({ "variants": { "": { "model": m } } })
                };
                write_json(&assets.join(format!("blockstates/{id}.json")), &blockstate)?;
                let own_blocks: Vec<String> = c.blocks.iter().map(|x| x.id.clone()).collect();
                write_json(&mb(""), &cuboid_model(b, &tex, modid, &own_blocks))?;
                item_model = m.clone();
            }
            "block" if b.kind == "battery" => {
                write_json(
                    &assets.join(format!("blockstates/{id}.json")),
                    &json!({ "variants": {
                        "facing=north": { "model": m },
                        "facing=east": { "model": m, "y": 90 },
                        "facing=south": { "model": m, "y": 180 },
                        "facing=west": { "model": m, "y": 270 }
                    } }),
                )?;
                write_json(&mb(""), &cube(&model, &ft))?;
                item_model = m.clone();
            }
            "block" if b.kind == "cable" => {
                let (core, side, inv) = crate::energy::cable_models(&ft[2]);
                write_json(&assets.join(format!("blockstates/{id}.json")), &crate::energy::cable_blockstate(&m))?;
                write_json(&mb("_core"), &core)?;
                write_json(&mb("_side"), &side)?;
                write_json(&mb("_inventory"), &inv)?;
                item_model = format!("{m}_inventory");
            }
            _ => {
                write_json(&assets.join(format!("blockstates/{id}.json")), &json!({ "variants": { "": { "model": m } } }))?;
                write_json(&mb(""), &cube(&model, &ft))?;
                item_model = m.clone();
            }
        }
        write_json(&assets.join(format!("models/item/{id}.json")), &json!({ "parent": item_model }))?;
        if client_items {
            write_json(&assets.join(format!("items/{id}.json")), &json!({ "model": { "type": "minecraft:model", "model": item_model } }))?;
        }

        // Loot
        let loot = match v.shape {
            "slab" => loot_slab(&full),
            "block" | "deepslate" if b.ore.enabled => loot_ore(&full, &b.ore),
            _ => loot_self(&full),
        };
        write_json(&data.join(format!("loot_table/blocks/{id}.json")), &loot)?;

        // Rezepte
        let recipe = data.join(format!("recipe/{id}.json"));
        let src = format!("{modid}:{}", b.id);
        match v.shape {
            "block" if b.recipe.enabled => write_json(&recipe, &recipe_json(p, id, &b.recipe))?,
            "stairs" => write_json(&recipe, &shaped_json(p, &full, &["A  ", "AA ", "AAA"], &[("A", &src)], 4))?,
            "slab" => write_json(&recipe, &shaped_json(p, &full, &["AAA"], &[("A", &src)], 6))?,
            "wall" => write_json(&recipe, &shaped_json(p, &full, &["AAA", "AAA"], &[("A", &src)], 6))?,
            "fence" => write_json(&recipe, &shaped_json(p, &full, &["ABA", "ABA"], &[("A", &src), ("B", "minecraft:stick")], 3))?,
            "button" => write_json(&recipe, &json!({ "type": "minecraft:crafting_shapeless", "category": "redstone", "ingredients": [ingredient_json(p, &src)], "result": { "id": full, "count": 1 } }))?,
            "pressure_plate" => write_json(&recipe, &shaped_json(p, &full, &["AA"], &[("A", &src)], 1))?,
            _ => remove_if_exists(recipe),
        }

    }

    for b in &c.blocks {
        ensure_texture(p, "block", &b.id)?;
        if b.ore.enabled && b.ore.deepslate && b.ore.dimension == "overworld" {
            // Eigene Tiefenschiefer-Textur, anfangs eine Kopie der Erz-Textur
            let deep = texture_path(p, "block", &format!("deepslate_{}", b.id));
            if !deep.exists() {
                let _ = std::fs::copy(texture_path(p, "block", &b.id), &deep);
            }
        }
        if !b.ore.enabled {
            continue;
        }
        // Weltgenerierung
        let o = &b.ore;
        let ore = format!("{modid}:{}", b.id);
        let targets = match o.dimension.as_str() {
            "nether" => vec![json!({ "target": { "predicate_type": "minecraft:block_match", "block": "minecraft:netherrack" }, "state": { "Name": ore } })],
            "end" => vec![json!({ "target": { "predicate_type": "minecraft:block_match", "block": "minecraft:end_stone" }, "state": { "Name": ore } })],
            _ => {
                let deep = if o.deepslate { format!("{modid}:deepslate_{}", b.id) } else { ore.clone() };
                vec![
                    json!({ "target": { "predicate_type": "minecraft:tag_match", "tag": "minecraft:stone_ore_replaceables" }, "state": { "Name": ore } }),
                    json!({ "target": { "predicate_type": "minecraft:tag_match", "tag": "minecraft:deepslate_ore_replaceables" }, "state": { "Name": deep } }),
                ]
            }
        };
        write_json(
            &data.join(format!("worldgen/configured_feature/{}.json", b.id)),
            &json!({ "type": "minecraft:ore", "config": { "size": o.vein_size.clamp(1, 64), "discard_chance_on_air_exposure": 0.0, "targets": targets } }),
        )?;
        let (lo, hi) = (o.min_y.min(o.max_y).clamp(-64, 320), o.max_y.max(o.min_y).clamp(-64, 320));
        write_json(
            &data.join(format!("worldgen/placed_feature/{}.json", b.id)),
            &json!({
                "feature": ore,
                "placement": [
                    { "type": "minecraft:count", "count": o.veins_per_chunk.clamp(1, 128) },
                    { "type": "minecraft:in_square" },
                    { "type": "minecraft:height_range", "height": { "type": "minecraft:uniform", "min_inclusive": { "absolute": lo }, "max_inclusive": { "absolute": hi } } },
                    { "type": "minecraft:biome" }
                ]
            }),
        )?;
        let biomes = match o.dimension.as_str() {
            "nether" => "#minecraft:is_nether",
            "end" => "#minecraft:is_end",
            _ => "#minecraft:is_overworld",
        };
        write_json(
            &data.join(format!("neoforge/biome_modifier/{}.json", b.id)),
            &json!({ "type": "neoforge:add_features", "biomes": biomes, "features": ore, "step": "underground_ores" }),
        )?;
    }

    for i in &c.items {
        let id = &i.id;
        let parent = if i.kind == "tool" { "minecraft:item/handheld" } else { "minecraft:item/generated" };
        let layer0 = if !i.texture.is_empty() && lib_ids.contains(&i.texture) { format!("{modid}:block/lib/{}", i.texture) } else { format!("{modid}:item/{id}") };
        write_json(&assets.join(format!("models/item/{id}.json")), &json!({ "parent": parent, "textures": { "layer0": layer0 } }))?;
        if client_items {
            write_json(&assets.join(format!("items/{id}.json")), &json!({ "model": { "type": "minecraft:model", "model": format!("{modid}:item/{id}") } }))?;
        }
        ensure_texture(p, "item", id)?;
        let recipe = data.join(format!("recipe/{id}.json"));
        if i.recipe.enabled {
            write_json(&recipe, &recipe_json(p, id, &i.recipe))?;
        } else {
            remove_if_exists(recipe);
        }
    }

    // Reparatur-Tags (Werkzeuge je Item, Rüstung je Material); alte entfernen
    let repair_dir = data.join("tags/item");
    let mut repair_keys: Vec<(String, String)> = c.items.iter().filter(|i| i.kind == "tool").map(|i| (i.id.clone(), i.repair_item.trim().to_string())).collect();
    for (mat, pieces) in armor_sets(c) {
        repair_keys.push((mat, pieces[0].repair_item.trim().to_string()));
    }
    if let Ok(entries) = std::fs::read_dir(&repair_dir) {
        for e in entries.flatten() {
            let name = e.file_name().to_string_lossy().to_string();
            if let Some(key) = name.strip_prefix("repairs_").and_then(|n| n.strip_suffix(".json")) {
                if !repair_keys.iter().any(|(k, _)| k == key) {
                    let _ = std::fs::remove_file(e.path());
                }
            }
        }
    }
    for (key, item) in &repair_keys {
        let values: Vec<Value> = if item.is_empty() { vec![] } else { vec![json!(item)] };
        write_json(&repair_dir.join(format!("repairs_{key}.json")), &json!({ "replace": false, "values": values }))?;
    }

    // Getragene Rüstung: Platzhalter-Texturen und (ab 1.21.4) Equipment-Definition
    for mat in armor_sets(c).keys() {
        let png = armor_placeholder(mat);
        write_if_missing(&texture_path(p, "armor", mat), &png)?;
        write_if_missing(&texture_path(p, "armor_legs", mat), &png)?;
        if api.materials_v2 {
            write_json(
                &assets.join(format!("equipment/{mat}.json")),
                &json!({ "layers": {
                    "humanoid": [{ "texture": format!("{modid}:{mat}") }],
                    "humanoid_leggings": [{ "texture": format!("{modid}:{mat}") }]
                } }),
            )?;
        }
    }

    // Kreaturen
    let mob_ids: Vec<String> = c.mobs.iter().map(|m| m.id.clone()).collect();
    for id in c.generated_mobs.iter().filter(|id| !mob_ids.contains(id)) {
        let egg = format!("{id}_spawn_egg");
        remove_if_exists(assets.join(format!("models/item/{egg}.json")));
        remove_if_exists(assets.join(format!("items/{egg}.json")));
        remove_if_exists(data.join(format!("loot_table/entities/{id}.json")));
        remove_if_exists(data.join(format!("neoforge/biome_modifier/{id}_spawns.json")));
        removed_keys.push(format!("entity.{modid}.{id}"));
        removed_keys.push(format!("item.{modid}.{egg}"));
    }
    for m in &c.mobs {
        let id = &m.id;
        let egg = format!("{id}_spawn_egg");
        let (prim, sec) = (parse_color(&m.egg_primary), parse_color(&m.egg_secondary));
        // Spawn-Ei
        if api.props_tools {
            let tex = texture_path(p, "item", &egg);
            if let Some(parent) = tex.parent() {
                std::fs::create_dir_all(parent).map_err(err)?;
            }
            std::fs::write(&tex, egg_png(prim, sec)).map_err(err)?;
            write_json(&assets.join(format!("models/item/{egg}.json")), &json!({ "parent": "minecraft:item/generated", "textures": { "layer0": format!("{modid}:item/{egg}") } }))?;
            write_json(&assets.join(format!("items/{egg}.json")), &json!({ "model": { "type": "minecraft:model", "model": format!("{modid}:item/{egg}") } }))?;
        } else if client_items {
            remove_if_exists(assets.join(format!("models/item/{egg}.json")));
            write_json(
                &assets.join(format!("items/{egg}.json")),
                &json!({ "model": { "type": "minecraft:model", "model": "minecraft:item/template_spawn_egg", "tints": [
                    { "type": "minecraft:constant", "value": prim as i64 - 0x1000000 },
                    { "type": "minecraft:constant", "value": sec as i64 - 0x1000000 }
                ] } }),
            )?;
        } else {
            write_json(&assets.join(format!("models/item/{egg}.json")), &json!({ "parent": "minecraft:item/template_spawn_egg" }))?;
        }
        // Textur der Kreatur (Platzhalter, bis eine gemalt oder übernommen wird)
        write_if_missing(&texture_path(p, "entity", id), &mob_placeholder(&m.model, prim))?;
        // Beute
        let pools = if m.drop.trim().is_empty() {
            json!([])
        } else {
            json!([{
                "rolls": 1,
                "entries": [{
                    "type": "minecraft:item",
                    "name": m.drop.trim(),
                    "functions": [
                        { "function": "minecraft:set_count", "count": { "type": "minecraft:uniform", "min": m.drop_min.min(64), "max": m.drop_max.max(m.drop_min).min(64) }, "add": false },
                        { "function": "minecraft:enchanted_count_increase", "enchantment": "minecraft:looting", "count": { "type": "minecraft:uniform", "min": 0, "max": 1 } }
                    ]
                }]
            }])
        };
        write_json(&data.join(format!("loot_table/entities/{id}.json")), &json!({ "type": "minecraft:entity", "pools": pools }))?;
        // Natürliches Spawnen
        let modifier = data.join(format!("neoforge/biome_modifier/{id}_spawns.json"));
        if m.spawn {
            let (min, max) = (m.group_min.clamp(1, 16), m.group_max.clamp(1, 16).max(m.group_min.clamp(1, 16)));
            let weight = m.weight.clamp(1, 1000);
            // NeoForge liest Gewicht und Gruppengröße in allen Versionen flach aus einem Objekt
            let spawners = json!({ "type": format!("{modid}:{id}"), "weight": weight, "minCount": min, "maxCount": max });
            write_json(&modifier, &json!({ "type": "neoforge:add_spawns", "biomes": biome_target(&m.biomes), "spawners": spawners }))?;
        } else {
            remove_if_exists(modifier);
        }
    }

    // Dateien aus Plugin-Editoren (alte, nicht mehr erzeugte Dateien werden entfernt)
    {
        let res = PathBuf::from(&p.path).join("src/main/resources");
        let track = PathBuf::from(&p.path).join(".anvil/plugin-files.json");
        let before: Vec<String> = read_json(&track).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
        let files = crate::plugins::editor_files(&c.plugin_data, modid);
        let now: Vec<String> = files.iter().map(|(f, _)| f.clone()).collect();
        for old in before.iter().filter(|f| !now.contains(f)) {
            remove_if_exists(res.join(old));
        }
        for (rel, text) in &files {
            let f = res.join(rel);
            if let Some(parent) = f.parent() {
                std::fs::create_dir_all(parent).map_err(err)?;
            }
            std::fs::write(&f, text).map_err(err)?;
        }
        if !now.is_empty() || !before.is_empty() {
            write_json(&track, &json!(now))?;
        }
        // Code und Dateien aus Plugins (contributes.files) – Pfade relativ zum Projekt
        let proj = PathBuf::from(&p.path);
        let track2 = proj.join(".anvil/plugin-code.json");
        let before2: Vec<String> = read_json(&track2).and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
        let ctx = crate::plugins::FileCtx { modid, root_pkg: &p.package, mc: &p.mc_version, data: &c.plugin_data };
        let files2 = crate::plugins::plugin_files(&used_plugins(c), &ctx);
        let now2: Vec<String> = files2.iter().map(|(f, _)| f.clone()).collect();
        for old in before2.iter().filter(|f| !now2.contains(f)) {
            if old.starts_with("src/main/") && !old.contains("..") {
                remove_if_exists(proj.join(old));
            }
        }
        for (rel, text) in &files2 {
            let f = proj.join(rel);
            if let Some(parent) = f.parent() {
                std::fs::create_dir_all(parent).map_err(err)?;
            }
            std::fs::write(&f, text).map_err(err)?;
        }
        if !now2.is_empty() || !before2.is_empty() {
            write_json(&track2, &json!(now2))?;
        }
        plugin_mod_deps(p, modid);
    }

    // Sprachdateien: erzeugte Namen + Übersetzungen aus dem Localization-Tab
    let entries = lang_entries(p, c);
    let ours: std::collections::HashSet<&str> = entries.iter().map(|e| e.key.as_str()).collect();
    let mut files: std::collections::BTreeMap<String, Vec<(String, String)>> = Default::default();
    // Deutsch ist eine normale Zusatzsprache: nur was im Sprachen-Tab übersetzt wurde
    files.insert("en_us".into(), entries.iter().map(|e| (e.key.clone(), e.en.clone())).collect());
    for e in &entries {
        for (code, text) in &e.legacy {
            files.entry(code.clone()).or_default().push((e.key.clone(), text.clone()));
        }
    }
    let valid_code = |c: &str| (2..=12).contains(&c.len()) && c.chars().all(|ch| ch.is_ascii_lowercase() || ch == '_');
    for code in c.languages.iter().chain(c.translations.keys()) {
        if valid_code(code) {
            files.entry(code.clone()).or_default();
        }
    }
    for (code, tr) in &c.translations {
        if !valid_code(code) {
            continue;
        }
        let set = files.entry(code.clone()).or_default();
        for (k, v) in tr {
            if ours.contains(k.as_str()) && !v.trim().is_empty() {
                set.retain(|(x, _)| x != k);
                set.push((k.clone(), v.trim().to_string()));
            }
        }
    }
    // Sprachdateien, die es schon gibt, aber nicht mehr gewählt sind: eigene Schlüssel entfernen
    if let Ok(dir) = std::fs::read_dir(assets.join("lang")) {
        for f in dir.flatten() {
            let name = f.file_name().to_string_lossy().trim_end_matches(".json").to_string();
            files.entry(name).or_default();
        }
    }
    for (code, set) in &files {
        let path = assets.join(format!("lang/{code}.json"));
        if !set.is_empty() || path.exists() {
            // eigene Schlüssel ohne Text in dieser Sprache entfernen (z. B. alte automatische Übersetzungen)
            let mut rm = removed_keys.clone();
            rm.extend(ours.iter().filter(|k| !set.iter().any(|(x, _)| x == *k)).map(|k| k.to_string()));
            merge_lang(&path, set, &rm)?;
        }
    }

    // Tags (Namensraum minecraft, Minecraft führt sie zusammen)
    let all_ours: Vec<String> = block_ids.iter().chain(c.generated_blocks.iter()).chain(item_ids.iter()).chain(c.generated_items.iter()).map(|id| format!("{modid}:{id}")).collect();
    // Werte aus dem Tags-Tab (jetzt und beim letzten Mal) werden in diesen Dateien erst später gesetzt
    let user_tags = user_tag_files(c, modid);
    let mut user_rm: std::collections::BTreeMap<PathBuf, Vec<String>> = Default::default();
    for (rel, vals) in user_tags.iter().chain(c.generated_tags.iter()) {
        user_rm.entry(res.join(rel)).or_default().extend(vals.iter().cloned());
    }
    let rm_for = |f: &Path| -> Vec<String> {
        let mut v = all_ours.clone();
        if let Some(x) = user_rm.get(f) {
            v.extend(x.iter().cloned());
        }
        v
    };
    let btags = res.join("data/minecraft/tags/block");
    let itags = res.join("data/minecraft/tags/item");
    let ids_where = |f: &dyn Fn(&Variant) -> bool| -> Vec<String> { variants.iter().filter(|v| f(v)).map(|v| format!("{modid}:{}", v.id)).collect() };
    for tool in ["pickaxe", "axe", "shovel", "hoe"] {
        merge_tag(&btags.join(format!("mineable/{tool}.json")), &ids_where(&|v| v.base.tool == tool), &rm_for(&btags.join(format!("mineable/{tool}.json"))))?;
    }
    for tier in ["stone", "iron", "diamond"] {
        merge_tag(&btags.join(format!("needs_{tier}_tool.json")), &ids_where(&|v| v.base.tool != "none" && v.base.tier == tier), &rm_for(&btags.join(format!("needs_{tier}_tool.json"))))?;
    }
    for (shape, tag) in [("stairs", "stairs"), ("slab", "slabs"), ("wall", "walls"), ("button", "buttons")] {
        let ours = ids_where(&|v| v.shape == shape);
        merge_tag(&btags.join(format!("{tag}.json")), &ours, &rm_for(&btags.join(format!("{tag}.json"))))?;
        merge_tag(&itags.join(format!("{tag}.json")), &ours, &rm_for(&itags.join(format!("{tag}.json"))))?;
    }
    let wooden = ids_where(&|v| v.shape == "fence" && v.base.material == "wood");
    let other_fences = ids_where(&|v| v.shape == "fence" && v.base.material != "wood");
    merge_tag(&btags.join("wooden_fences.json"), &wooden, &rm_for(&btags.join("wooden_fences.json")))?;
    merge_tag(&itags.join("wooden_fences.json"), &wooden, &rm_for(&itags.join("wooden_fences.json")))?;
    merge_tag(&btags.join("fences.json"), &other_fences, &rm_for(&btags.join("fences.json")))?;
    merge_tag(&itags.join("fences.json"), &other_fences, &rm_for(&itags.join("fences.json")))?;
    let ores = ids_where(&|v| v.base.ore.enabled && matches!(v.shape, "block" | "deepslate"));
    merge_tag(&res.join("data/c/tags/block/ores.json"), &ores, &rm_for(&res.join("data/c/tags/block/ores.json")))?;
    merge_tag(&res.join("data/c/tags/item/ores.json"), &ores, &rm_for(&res.join("data/c/tags/item/ores.json")))?;
    let item_ids_where = |f: &dyn Fn(&ItemDef) -> bool| -> Vec<String> { c.items.iter().filter(|i| f(i)).map(|i| format!("{modid}:{}", i.id)).collect() };
    for (t, tag) in [("sword", "swords"), ("pickaxe", "pickaxes"), ("axe", "axes"), ("shovel", "shovels"), ("hoe", "hoes")] {
        merge_tag(&itags.join(format!("{tag}.json")), &item_ids_where(&|i| i.kind == "tool" && i.tool_type == t), &rm_for(&itags.join(format!("{tag}.json"))))?;
    }
    for (slot, tag) in [("helmet", "head_armor"), ("chestplate", "chest_armor"), ("leggings", "leg_armor"), ("boots", "foot_armor")] {
        merge_tag(&itags.join(format!("{tag}.json")), &item_ids_where(&|i| i.kind == "armor" && i.armor_slot == slot), &rm_for(&itags.join(format!("{tag}.json"))))?;
    }

    // Dimensionen
    let dim_ids: Vec<String> = c.dimensions.iter().filter(|d| valid_id(&d.id)).map(|d| d.id.clone()).collect();
    for id in c.generated_dims.iter().filter(|id| !dim_ids.contains(id)) {
        remove_if_exists(data.join(format!("dimension_type/{id}.json")));
        remove_if_exists(data.join(format!("worldgen/noise_settings/{id}.json")));
        remove_if_exists(data.join(format!("dimension/{id}.json")));
    }
    let mut generated_structures: Vec<String> = vec![];
    {
        let own_blocks: Vec<String> = variants.iter().map(|v| v.id.clone()).collect();
        let resolve = |s: &str| -> String {
            if let Some(dim) = s.strip_prefix('#') {
                format!("{modid}:{dim}")
            } else if s.contains(':') {
                s.to_string()
            } else if own_blocks.iter().any(|b| b == s) {
                format!("{modid}:{s}")
            } else {
                format!("minecraft:{s}")
            }
        };
        let at_least = |v: (u32, u32, u32)| mc_at_least(&p.mc_version, v);
        let mut structure_tags: std::collections::BTreeMap<String, Vec<String>> = std::collections::BTreeMap::new();
        let mut own_structure_biomes: std::collections::BTreeMap<String, Vec<String>> = std::collections::BTreeMap::new();
        for d in c.dimensions.iter().filter(|d| valid_id(&d.id) && d.portal) {
            let id = crate::portal::block_id(d);
            let (bs, model, png, meta) = crate::portal::portal_assets(d, modid);
            for dir in ["blockstates", "models/block", "textures/block"] {
                std::fs::create_dir_all(assets.join(dir)).map_err(err)?;
            }
            write_json(&assets.join(format!("blockstates/{id}.json")), &bs)?;
            write_json(&assets.join(format!("models/block/{id}.json")), &model)?;
            std::fs::write(assets.join(format!("textures/block/{id}.png")), png).map_err(err)?;
            write_json(&assets.join(format!("textures/block/{id}.png.mcmeta")), &meta)?;
        }
        for d in c.dimensions.iter().filter(|d| valid_id(&d.id)) {
            let out = crate::dimension::files(d, &at_least, &resolve);
            for (rel, v) in out.files {
                let path = data.join(rel);
                if let Some(parent) = path.parent() {
                    std::fs::create_dir_all(parent).map_err(err)?;
                }
                write_json(&path, &v)?;
            }
            for (tag, biome) in out.structure_tags {
                structure_tags.entry(tag).or_default().push(biome);
            }
            for (id, biome) in out.own_structure_tags {
                own_structure_biomes.entry(id).or_default().push(biome);
            }
        }
        // Strukturen in eigenen Biomen: Biome an die Vanilla-Tags anhängen
        let tag_dir = data.parent().map(|d| d.join("minecraft/tags/worldgen/biome/has_structure"));
        if let Some(dir) = tag_dir {
            if dir.exists() {
                for f in std::fs::read_dir(&dir).map_err(err)?.flatten() {
                    // Nur Dateien entfernen, die ausschließlich eigene Biome enthalten
                    let own = std::fs::read_to_string(f.path())
                        .ok()
                        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
                        .and_then(|v| v["values"].as_array().map(|a| !a.is_empty() && a.iter().all(|x| x.as_str().is_some_and(|x| x.starts_with(&format!("{modid}:"))))))
                        .unwrap_or(false);
                    if own {
                        let _ = std::fs::remove_file(f.path());
                    }
                }
            }
            if !structure_tags.is_empty() {
                std::fs::create_dir_all(&dir).map_err(err)?;
                for (tag, values) in structure_tags {
                    write_json(&dir.join(format!("{tag}.json")), &serde_json::json!({ "replace": false, "values": values }))?;
                }
            }
        }
        // Eigene Strukturen (im Spiel mit dem Strukturblock gebaut)
        let mut struct_ids = vec![];
        for st in c.structures.iter().filter(|x| valid_id(&x.id)) {
            let extra = own_structure_biomes.get(&st.id).cloned().unwrap_or_default();
            for (rel, v) in crate::structures::files(st, modid, &extra) {
                let path = data.join(rel);
                if let Some(parent) = path.parent() {
                    std::fs::create_dir_all(parent).map_err(err)?;
                }
                write_json(&path, &v)?;
            }
            struct_ids.push(st.id.clone());
        }
        for old in c.generated_structures.iter().filter(|o| !struct_ids.contains(o)) {
            for rel in [
                format!("worldgen/structure/{old}.json"),
                format!("worldgen/structure_set/{old}.json"),
                format!("worldgen/template_pool/{old}/start.json"),
                format!("tags/worldgen/biome/has_structure/{old}.json"),
            ] {
                let _ = std::fs::remove_file(data.join(rel));
            }
        }
        generated_structures = struct_ids;
    }

    // Tags-Tab: eigene Tags ganz schreiben, Minecraft-/andere Tags ergänzen
    {
        let all_files: std::collections::BTreeSet<String> = user_tags.keys().chain(c.generated_tags.keys()).cloned().collect();
        for rel in &all_files {
            let file = res.join(rel);
            let now = user_tags.get(rel).cloned().unwrap_or_default();
            if rel.starts_with(&format!("data/{modid}/")) {
                if now.is_empty() {
                    let _ = std::fs::remove_file(&file);
                } else {
                    write_json(&file, &json!({ "replace": false, "values": now }))?;
                }
            } else {
                let mut rm = now.clone();
                rm.extend(c.generated_tags.get(rel).cloned().unwrap_or_default());
                // Werte, die Anvil hier selbst einträgt, nicht doppelt schreiben
                let existing: Vec<String> = read_json(&file).and_then(|v| v["values"].as_array().cloned()).unwrap_or_default().iter().filter_map(|v| v.as_str().map(String::from)).collect();
                let auto: Vec<String> = existing.into_iter().filter(|v| !rm.contains(v)).collect();
                let add: Vec<String> = now.iter().filter(|v| !auto.contains(v)).cloned().collect();
                merge_tag(&file, &add, &rm)?;
            }
        }
        c.generated_tags = user_tags;
    }

    c.generated_blocks = block_ids;
    c.generated_items = item_ids;
    c.generated_mobs = mob_ids;
    c.generated_dims = dim_ids;
    c.generated_structures = generated_structures;
    c.generator_version = GENERATOR_VERSION;
    save_file(p, c)?;
    LAST_JAVA_CHANGED.store(java_changed, std::sync::atomic::Ordering::SeqCst);
    Ok(registration)
}

/// Ob beim letzten Erzeugen der Java-Code geändert wurde (dann ist ein Neustart nötig)
static LAST_JAVA_CHANGED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(true);

/// Kleiner Helfer in der Mod: lädt Texturen, Namen, Rezepte usw. im laufenden Spiel neu,
/// sobald Anvil Studio die Datei `.anvil-reload` im Spielordner aktualisiert.
fn write_dev_reload(p: &Project, java: &Path) -> Result<(), String> {
    let pkg = &p.package;
    let common = format!(
        r#"// AUTOMATISCH ERZEUGT von Anvil Studio – Schnelles Testen (Neu laden ohne Neustart).
package {pkg}.anvil;

import java.nio.file.Files;
import java.nio.file.Path;
import net.minecraft.network.chat.Component;
import net.minecraft.server.MinecraftServer;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.tick.ServerTickEvent;

/** Nur aktiv, wenn Anvil Studio die Datei .anvil-reload schreibt – im normalen Spiel passiert nichts. */
public final class AnvilDevReload {{
    static final Path MARKER = Path.of(".anvil-reload");
    private static long last = -1;
    private static int ticks;

    private AnvilDevReload() {{}}

    static long stamp() {{
        try {{
            return Files.exists(MARKER) ? Files.getLastModifiedTime(MARKER).toMillis() : 0;
        }} catch (Exception e) {{
            return 0;
        }}
    }}

    public static void init() {{
        NeoForge.EVENT_BUS.addListener(AnvilDevReload::onServerTick);
        try {{
            Class.forName("net.minecraft.client.Minecraft");
            Class.forName("{pkg}.anvil.AnvilDevReloadClient").getMethod("init").invoke(null);
        }} catch (Throwable ignored) {{
            // Server ohne Client-Klassen
        }}
    }}

    private static void onServerTick(ServerTickEvent.Post event) {{
        if (++ticks % 20 != 0) return;
        long now = stamp();
        if (last < 0) {{
            last = now;
            return;
        }}
        if (now == last) return;
        last = now;
        MinecraftServer server = event.getServer();
        server.getCommands().performPrefixedCommand(server.createCommandSourceStack().withSuppressedOutput(), "reload");
        server.getPlayerList().broadcastSystemMessage(Component.literal("\u00a7a[Anvil Studio]\u00a7r Rezepte, Loot und Daten neu geladen"), false);
    }}
}}
"#
    );
    let client = format!(
        r#"// AUTOMATISCH ERZEUGT von Anvil Studio – Schnelles Testen (nur Client).
package {pkg}.anvil;

import net.minecraft.client.Minecraft;
import net.neoforged.neoforge.client.event.ClientTickEvent;
import net.neoforged.neoforge.common.NeoForge;

public final class AnvilDevReloadClient {{
    private static long last = -1;
    private static int ticks;

    private AnvilDevReloadClient() {{}}

    public static void init() {{
        NeoForge.EVENT_BUS.addListener(AnvilDevReloadClient::onClientTick);
    }}

    private static void onClientTick(ClientTickEvent.Post event) {{
        if (++ticks % 20 != 0) return;
        long now = AnvilDevReload.stamp();
        if (last < 0) {{
            last = now;
            return;
        }}
        if (now == last) return;
        last = now;
        Minecraft.getInstance().reloadResourcePacks();
    }}
}}
"#
    );
    std::fs::write(java.with_file_name("AnvilDevReload.java"), common).map_err(err)?;
    std::fs::write(java.with_file_name("AnvilDevReloadClient.java"), client).map_err(err)?;
    Ok(())
}

/// Geänderte Texturen, Modelle, Namen, Rezepte und Loot ins laufende Spiel bringen.
/// Rückgabe: Anzahl kopierter Dateien.
#[tauri::command]
pub fn content_hot_reload(app: AppHandle, project_id: String) -> Result<usize, String> {
    let p = crate::projects::get(&app, &project_id)?;
    let src = root(&p).join("src/main/resources");
    let dst = root(&p).join("build/resources/main");
    let mut copied = 0;
    for sub in ["assets", "data"] {
        let from = src.join(sub);
        if !from.exists() {
            continue;
        }
        for e in walkdir::WalkDir::new(&from).into_iter().flatten() {
            if !e.file_type().is_file() {
                continue;
            }
            let rel = e.path().strip_prefix(&src).map_err(err)?;
            let target = dst.join(rel);
            let same = std::fs::metadata(&target).ok().map(|m| m.len()) == e.metadata().ok().map(|m| m.len())
                && std::fs::read(&target).ok() == std::fs::read(e.path()).ok();
            if same {
                continue;
            }
            if let Some(parent) = target.parent() {
                std::fs::create_dir_all(parent).map_err(err)?;
            }
            std::fs::copy(e.path(), &target).map_err(err)?;
            copied += 1;
        }
    }
    // Spielordner benachrichtigen
    let mut dirs = vec![root(&p).join("run")];
    if let Ok(entries) = std::fs::read_dir(root(&p).join("runs")) {
        dirs.extend(entries.flatten().map(|e| e.path()));
    }
    let stamp = crate::util::now().to_string();
    for d in dirs.into_iter().filter(|d| d.is_dir()) {
        let _ = std::fs::write(d.join(".anvil-reload"), &stamp);
    }
    Ok(copied)
}

// ---- Befehle -------------------------------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    content: Content,
    /// Java-Code geändert → Neustart nötig, sonst reicht Neu laden
    java_changed: bool,
    /// "ok" | "added" | Anleitung
    registration: String,
}

#[tauri::command]
pub fn content_load(app: AppHandle, project_id: String) -> Result<Content, String> {
    let p = crate::projects::get(&app, &project_id)?;
    Ok(load(&p)?.0)
}

#[tauri::command]
pub fn content_save(app: AppHandle, project_id: String, content: Content) -> Result<SaveResult, String> {
    let p = crate::projects::get(&app, &project_id)?;
    // Bisher erzeugte IDs aus der Datei übernehmen (nicht aus der Oberfläche)
    let (old, _) = load(&p)?;
    let mut c = content;
    c.generated_blocks = old.generated_blocks;
    c.generated_items = old.generated_items;
    c.generated_mobs = old.generated_mobs;
    c.generated_dims = old.generated_dims;
    c.generated_structures = old.generated_structures;
    c.generated_tags = old.generated_tags;
    let registration = generate(&p, &mut c)?;
    let java_changed = LAST_JAVA_CHANGED.load(std::sync::atomic::Ordering::SeqCst);
    Ok(SaveResult { content: c, registration, java_changed })
}

fn check_kind(kind: &str, id: &str) -> Result<(), String> {
    if !matches!(kind, "block" | "item" | "armor" | "armor_legs" | "entity") || !valid_id(id) {
        return Err("Ungültige Textur".into());
    }
    Ok(())
}

#[tauri::command]
pub fn texture_get(app: AppHandle, project_id: String, kind: String, id: String) -> Result<Option<String>, String> {
    check_kind(&kind, &id)?;
    let p = crate::projects::get(&app, &project_id)?;
    let path = texture_path(&p, &kind, &id);
    if !path.exists() {
        return Ok(None);
    }
    Ok(Some(base64::engine::general_purpose::STANDARD.encode(std::fs::read(path).map_err(err)?)))
}

#[tauri::command]
pub fn texture_save(app: AppHandle, project_id: String, kind: String, id: String, png_base64: String) -> Result<(), String> {
    check_kind(&kind, &id)?;
    let p = crate::projects::get(&app, &project_id)?;
    let b64 = png_base64.split_once(',').map(|(_, b)| b).unwrap_or(&png_base64);
    let bytes = base64::engine::general_purpose::STANDARD.decode(b64.trim()).map_err(err)?;
    if bytes.len() > 1024 * 1024 || !bytes.starts_with(&[0x89, b'P', b'N', b'G']) {
        return Err("Keine gültige PNG-Datei".into());
    }
    let path = texture_path(&p, &kind, &id);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(err)?;
    }
    std::fs::write(path, bytes).map_err(err)
}

/// Beim Öffnen eines Projekts: Formate migrieren und bei neuen Vorlagen neu erzeugen.
/// Gibt Hinweise für die Oberfläche zurück.
#[tauri::command]
pub fn project_open(app: AppHandle, project_id: String) -> Result<Vec<String>, String> {
    let p = crate::projects::get(&app, &project_id)?;
    let mut notes = vec![];
    let (mut c, migrated) = load(&p)?;
    if migrated {
        notes.push("Die Projektdaten wurden auf das neue Format umgestellt (Sicherung in .anvil/backups).".to_string());
    }
    let has_content = !c.blocks.is_empty() || !c.items.is_empty() || !c.mobs.is_empty();
    if has_content && (migrated || c.generator_version < GENERATOR_VERSION) {
        let file = content_file(&p);
        if file.exists() {
            backup(&p, &file, "content-before-regenerate");
        }
        generate(&p, &mut c)?;
        notes.push("Blöcke & Items wurden mit den Vorlagen dieser Anvil-Studio-Version neu erzeugt.".to_string());
    } else if migrated {
        save_file(&p, &c)?;
    }
    Ok(notes)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project(dir: &Path, mc: &str) -> Project {
        Project {
            id: "t".into(),
            name: "Test Mod".into(),
            mod_id: "testmod".into(),
            package: "de.test.testmod".into(),
            mc_version: mc.into(),
            loader: "neoforge".into(),
            path: dir.to_string_lossy().to_string(),
            created_at: 0,
            last_run: None,
        }
    }

    #[test]
    fn versions() {
        assert!(mc_at_least("1.21.4", (1, 21, 4)));
        assert!(mc_at_least("1.21.10", (1, 21, 4)));
        assert!(!mc_at_least("1.21.1", (1, 21, 2)));
    }

    #[test]
    fn recipes_follow_version() {
        let dir = std::env::temp_dir();
        let mut r = Recipe { enabled: true, shaped: true, grid: vec![String::new(); 9], count: 2, ..Default::default() };
        r.grid[4] = "minecraft:diamond".into();
        r.grid[7] = "#minecraft:planks".into();
        let old = recipe_json(&project(&dir, "1.21.1"), "ruby", &r);
        assert_eq!(old["pattern"], json!(["A", "B"]));
        assert_eq!(old["key"]["A"], json!({ "item": "minecraft:diamond" }));
        assert_eq!(old["key"]["B"], json!({ "tag": "minecraft:planks" }));
        let new = recipe_json(&project(&dir, "1.21.4"), "ruby", &r);
        assert_eq!(new["key"]["A"], json!("minecraft:diamond"));
        assert_eq!(new["result"], json!({ "id": "testmod:ruby", "count": 2 }));
        let mut s = Recipe { enabled: true, kind: "smelting".into(), grid: vec![String::new(); 9], ..Default::default() };
        s.grid[4] = "minecraft:raw_iron".into();
        let old = recipe_json(&project(&dir, "1.21.1"), "ruby", &s);
        assert_eq!(old["ingredient"], json!({ "item": "minecraft:raw_iron" }));
        assert_eq!(old["cookingtime"], json!(200));
        let new = recipe_json(&project(&dir, "1.21.4"), "ruby", &s);
        assert_eq!(new["ingredient"], json!("minecraft:raw_iron"));
    }

    /// Erzeugt Inhalte in ein entpacktes MDK (ANVIL_TEST_PROJECT=Ordner, vorher kopiert).
    #[test]
    fn generate_into_mdk() {
        let Ok(dir) = std::env::var("ANVIL_TEST_PROJECT") else { return };
        let dir = PathBuf::from(dir);
        let mc = std::env::var("ANVIL_TEST_MC").unwrap_or("1.21.1".into());
        let mut p = project(&dir, &mc);
        p.mod_id = std::env::var("ANVIL_TEST_MODID").unwrap_or("kristallhoehlen".into());
        p.package = std::env::var("ANVIL_TEST_PACKAGE").unwrap_or("de.sebigames.kristallhoehlen".into());
        let mut c = Content::default();
        // Textur-Bibliothek: Seiten einzeln, animierte Textur, Item-Textur
        let lib = crate::textures::lib_dir(&dir);
        std::fs::create_dir_all(&lib).unwrap();
        for t in ["rubin_oben", "rubin_seite"] {
            std::fs::write(lib.join(format!("{t}.png")), test_png()).unwrap();
        }
        std::fs::write(lib.join("glut.png"), png_rgba(16, 32, |_, y| [255, (y * 8) as u8, 0, 255])).unwrap();
        std::fs::write(lib.join("glut.json"), r#"{"size":16,"frametime":5,"frames":[{},{}]}"#).unwrap();
        c.blocks.push(BlockDef {
            id: "ruby_block".into(),
            name_de: "Rubinblock".into(),
            light: 7,
            tier: "iron".into(),
            faces: Faces { mode: "each".into(), top: "rubin_oben".into(), bottom: "glut".into(), north: "rubin_seite".into(), east: "gibtsnicht".into(), ..Default::default() },
            ..Default::default()
        });
        c.blocks.push(BlockDef { id: "dream_glass".into(), name_de: "Traumglas".into(), material: "glass".into(), tool: "none".into(), ..Default::default() });
        let mut recipe = Recipe { enabled: true, shaped: true, grid: vec![String::new(); 9], count: 1, ..Default::default() };
        for i in 0..9 {
            recipe.grid[i] = format!("{}:ruby", p.mod_id);
        }
        c.blocks[0].recipe = recipe;
        c.items.push(ItemDef { id: "ruby".into(), name_de: "Rubin".into(), rarity: "rare".into(), texture: "glut".into(), ..Default::default() });
        let mut smelt = Recipe { enabled: true, kind: "smelting".into(), grid: vec![String::new(); 9], ..Default::default() };
        smelt.grid[0] = "minecraft:sweet_berries".into();
        c.items.push(ItemDef { id: "dream_berry".into(), name_de: "Traumbeere".into(), food: true, recipe: smelt, ..Default::default() });
        // Formen, Erz mit Weltgenerierung, Werkzeuge und Rüstung
        c.blocks[0].shapes = vec!["stairs".into(), "slab".into(), "wall".into(), "fence".into()];
        c.blocks.push(BlockDef {
            id: "ruby_ore".into(),
            name_de: "Rubinerz".into(),
            hardness: 3.0,
            tier: "iron".into(),
            ore: OreDef { enabled: true, drop: format!("{}:ruby", p.mod_id), xp_min: 3, xp_max: 7, ..Default::default() },
            ..Default::default()
        });
        c.blocks.push(BlockDef { id: "nether_ruby_ore".into(), ore: OreDef { enabled: true, dimension: "nether".into(), ..Default::default() }, ..Default::default() });
        for (t, dmg, spd) in [("sword", 7.0, 1.6), ("pickaxe", 5.0, 1.2), ("axe", 9.0, 1.0), ("shovel", 5.5, 1.0), ("hoe", 1.0, 4.0)] {
            c.items.push(ItemDef {
                id: format!("ruby_{t}"),
                kind: "tool".into(),
                tool_type: t.into(),
                attack_damage: dmg,
                attack_speed: spd,
                repair_item: format!("{}:ruby", p.mod_id),
                ..Default::default()
            });
        }
        for (slot, def) in [("helmet", 3), ("chestplate", 8), ("leggings", 6), ("boots", 3)] {
            c.items.push(ItemDef {
                id: format!("ruby_{slot}"),
                kind: "armor".into(),
                armor_slot: slot.into(),
                armor_material: "ruby".into(),
                defense: def,
                durability: 25,
                toughness: 1.0,
                repair_item: format!("{}:ruby", p.mod_id),
                ..Default::default()
            });
        }
        c.tab_icon = "ruby_sword".into();
        // zusätzliche Kreativ-Tabs: einer mit Inhalten, einer leer (darf nicht erzeugt werden)
        c.tabs = vec![
            CreativeTab { id: "gems".into(), name: "Gems".into(), icon: "ruby".into() },
            CreativeTab { id: "leer".into(), name: "Empty".into(), icon: String::new() },
            CreativeTab { id: "werkzeuge".into(), name: "Tools".into(), icon: String::new() },
        ];
        if let Some(i) = c.items.iter_mut().find(|i| i.id == "ruby") {
            i.tab = "gems".into();
        }
        if let Some(i) = c.items.iter_mut().find(|i| i.id == "ruby_sword") {
            i.tab = "werkzeuge".into();
        }
        if let Some(b) = c.blocks.get_mut(0) {
            b.tab = "gems".into();
        }
        if let Some(b) = c.blocks.get_mut(1) {
            b.tab = "none".into();
        }
        // Redstone, Lager, Rezeptarten, Brauen, Ereignisse, weitere Sprachen
        c.blocks[0].shapes.extend(["button".to_string(), "pressure_plate".to_string()]);
        c.blocks[0].names.insert("fr".into(), "Cristal".into());
        c.blocks.push(BlockDef { id: "crystal_lamp".into(), kind: "lamp".into(), ..Default::default() });
        let cub = |f: [f32; 3], t: [f32; 3], tex: &str| Cuboid { from: f, to: t, tex: tex.into() };
        c.blocks.push(BlockDef {
            id: "ruby_table".into(),
            material: "wood".into(),
            model: vec![cub([0.0, 13.0, 0.0], [16.0, 16.0, 16.0], ""), cub([1.0, 0.0, 1.0], [3.0, 13.0, 3.0], "minecraft:oak_planks"), cub([13.0, 0.0, 13.0], [15.0, 13.0, 15.0], "ruby_block")],
            rotate: true,
            ..Default::default()
        });
        c.blocks.push(BlockDef { id: "ruby_pillar".into(), model: vec![cub([12.0, 0.0, 4.0], [4.0, 16.0, 12.0], "")], ..Default::default() });
        c.blocks.push(BlockDef { id: "crystal_chest".into(), kind: "storage".into(), rows: 6, material: "wood".into(), tool: "axe".into(), ..Default::default() });
        // Werkbank und Maschine mit eigenen Rezepten
        let m = p.mod_id.clone();
        let mut wb_grid = vec![String::new(); 9];
        wb_grid[0] = format!("{m}:ruby");
        wb_grid[4] = "#minecraft:planks".into();
        c.blocks.push(BlockDef {
            id: "ruby_workbench".into(),
            kind: "workbench".into(),
            material: "wood".into(),
            tool: "axe".into(),
            workbench_recipes: vec![
                WorkbenchRecipe { shaped: true, grid: wb_grid.clone(), result: format!("{m}:dream_glass"), count: 2 },
                WorkbenchRecipe { shaped: false, grid: wb_grid, result: "minecraft:diamond".into(), count: 1 },
            ],
            ..Default::default()
        });
        c.blocks.push(BlockDef {
            id: "ruby_press".into(),
            kind: "machine".into(),
            material: "metal".into(),
            machine: MachineDef {
                fuel: true,
                recipes: vec![MachineRecipe { input: format!("{m}:ruby"), input_count: 2, output: format!("{m}:ruby_block"), output_count: 1, time: 100 }],
                gui: "presse".into(),
                electric: false,
            },
            ..Default::default()
        });
        c.blocks.push(BlockDef {
            id: "ruby_grinder".into(),
            kind: "machine".into(),
            machine: MachineDef { fuel: false, electric: true, recipes: vec![MachineRecipe { input: "#minecraft:logs".into(), output: "minecraft:stick".into(), output_count: 8, ..Default::default() }], ..Default::default() },
            ..Default::default()
        });
        // Strom: Generatoren (Brennstoff mit Oberfläche, Sonne), Akku, Kabel
        for (id, kind, source, gui) in [("coal_generator", "generator", "fuel", "generator_gui"), ("solar_panel", "generator", "solar", ""), ("ruby_battery", "battery", "", "generator_gui"), ("ruby_cable", "cable", "", "")] {
            c.blocks.push(BlockDef {
                id: id.into(),
                kind: kind.into(),
                material: "metal".into(),
                energy: crate::energy::EnergyDef { source: source.into(), ..Default::default() },
                gui: gui.into(),
                faces: if id == "ruby_battery" { Faces { mode: "each".into(), top: "rubin_oben".into(), bottom: "rubin_oben".into(), north: "glut".into(), south: "rubin_seite".into(), east: "rubin_seite".into(), west: "rubin_seite".into(), ..Default::default() } } else { Faces::default() },
                ..Default::default()
            });
        }
        for (kind, id) in [("blasting", "blast_gem"), ("smoking", "smoked_gem"), ("campfire", "camp_gem"), ("stonecutting", "cut_gem"), ("smithing", "smith_gem")] {
            let mut r = Recipe { enabled: true, kind: kind.into(), grid: vec![String::new(); 9], ..Default::default() };
            r.grid[0] = "minecraft:netherite_upgrade_smithing_template".into();
            r.grid[1] = "minecraft:diamond".into();
            r.grid[2] = "minecraft:netherite_ingot".into();
            if kind != "smithing" {
                r.grid[0] = "minecraft:cobblestone".into();
            }
            c.items.push(ItemDef { id: id.into(), recipe: r, ..Default::default() });
        }
        c.brewing.push(BrewDef { input: "awkward".into(), ingredient: format!("{}:ruby", p.mod_id), output: "swiftness".into() });
        let act = |kind: &str, value: &str, amount: f32| ActionDef { kind: kind.into(), value: value.into(), amount, duration: 5, to: "player".into() };
        let all = vec![
            act("effect", "minecraft:speed", 2.0),
            act("give_item", "minecraft:diamond", 1.0),
            act("message", "Hallo \"Welt\"", 0.0),
            act("sound", "minecraft:entity.experience_orb.pickup", 0.0),
            act("explode", "", 1.0),
            act("fire", "", 0.0),
            act("xp", "", 5.0),
            act("heal", "", 4.0),
            act("launch", "", 2.0),
        ];
        for (trigger, target) in [
            ("right_click_block", "crystal_lamp"),
            ("right_click_item", "ruby"),
            ("break_block", "ruby_block"),
            ("place_block", "ruby_block"),
            ("use_item", "dream_berry"),
            ("entity_hurt", "crystal_cow"),
            ("entity_killed", "crystal_zombie"),
        ] {
            c.events.push(EventDef { trigger: trigger.into(), target: target.into(), cancel: trigger == "break_block", actions: all.clone() });
        }
        // Eigene Dimensionen
        c.dimensions.push(crate::dimension::DimDef {
            id: "traumland".into(),
            name_de: "Traumland".into(),
            name_en: "Dreamland".into(),
            portal: true,
            portal_frame: "ruby_block".into(),
            portal_color: "#e0435f".into(),
            top_block: "ruby_block".into(),
            fill_block: "minecraft:clay".into(),
            stone_block: "ruby_ore".into(),
            fluid: "water".into(),
            biome: "overworld".into(),
            time: "normal".into(),
            sky: "overworld".into(),
            ambient_light: 0.1,
            sea_level: 63,
            ..Default::default()
        });
        c.dimensions.push(crate::dimension::DimDef {
            id: "inselwelt".into(),
            name_de: "Inselwelt".into(),
            portal: true,
            arrival: "fixed".into(),
            arrival_x: 0,
            arrival_y: 120,
            arrival_z: 0,
            arrival_block: "minecraft:glass".into(),
            template: "overworld".into(),
            biome_mode: "own".into(),
            biomes: vec![
                crate::dimension::DimBiome { id: "wiese".into(), base: "cherry_grove".into(), ..Default::default() },
                crate::dimension::DimBiome { id: "duene".into(), base: "desert".into(), top_block: "minecraft:sand".into(), fill_block: "minecraft:sandstone".into(), ..Default::default() },
            ],
            stone_block: "minecraft:calcite".into(),
            deep_block: "minecraft:tuff".into(),
            ores: vec![
                crate::dimension::DimOre { block: "ruby_ore".into(), size: 6, count: 4.0, min_y: -40, max_y: 60, ..Default::default() },
                crate::dimension::DimOre { block: "minecraft:diamond_ore".into(), deep_block: "minecraft:deepslate_diamond_ore".into(), size: 4, count: 0.5, min_y: -64, max_y: 0, ..Default::default() },
            ],
            structures: vec!["village_plains".into(), "ruined_portal_standard".into()],
            spawns: vec![crate::dimension::DimSpawn { entity: "crystal_cow".into(), category: "creature".into(), weight: 20, min: 1, max: 3 }],
            islands: true,
            islands_amount: 0.6,
            land: 0.05,
            no_noise_caves: true,
            no_canyons: true,
            fluid: "water".into(),
            sea_level: 63,
            sky_color: "#88ccff".into(),
            weather: "rain".into(),
            biome_size: 2.0,
            ..Default::default()
        });
        // Knoten-Modus mit allen Knotenarten
        {
            use crate::dimension::{TGraph, TLink, TNode};
            let n = |id: &str, kind: &str, props: &[(&str, serde_json::Value)]| TNode {
                id: id.into(),
                kind: kind.into(),
                props: props.iter().map(|(k, v)| (k.to_string(), v.clone())).collect(),
                ..Default::default()
            };
            let l = |from: &str, to: &str, port: &str| TLink { from: from.into(), to: to.into(), port: port.into() };
            let graph = TGraph {
                nodes: vec![
                    n("kont", "noise", &[("size", 800.into()), ("octaves", 4.into())]),
                    n("kurve", "curve", &[("shape", "s".into())]),
                    n("gipfel", "noise", &[("size", 220.into()), ("octaves", 6.into())]),
                    n("treppe", "curve", &[("shape", "steps".into()), ("points", 5.into())]),
                    n("mal", "math", &[("op", "mul".into()), ("b", 1.8.into())]),
                    n("plus", "math", &[("op", "add".into())]),
                    n("klippen", "noise", &[("size", 60.into()), ("dim", "3d".into()), ("strength", 0.3.into())]),
                    n("y", "ygrad", &[("top", (-1).into()), ("bottom", 1.into())]),
                    n("mitte", "distance", &[("scale", 2000.into())]),
                    n("biom", "biome", &[("value", "erosion".into())]),
                    n("grenze", "clamp", &[("min", (-1).into()), ("max", 1.into())]),
                    n("misch", "mix", &[("t", 0.3.into())]),
                    n("zufall", "random", &[("strength", 0.05.into())]),
                    n("abs", "math", &[("op", "abs".into())]),
                    n("summe", "math", &[("op", "add".into())]),
                    n("summe2", "math", &[("op", "sub".into())]),
                    n("out", "output", &[]),
                ],
                links: vec![
                    l("kont", "kurve", "in"),
                    l("gipfel", "treppe", "in"),
                    l("treppe", "mal", "a"),
                    l("kurve", "plus", "a"),
                    l("mal", "plus", "b"),
                    l("plus", "grenze", "in"),
                    l("grenze", "misch", "a"),
                    l("biom", "misch", "b"),
                    l("misch", "summe", "a"),
                    l("y", "summe", "b"),
                    l("summe", "summe2", "a"),
                    l("mitte", "abs", "a"),
                    l("abs", "summe2", "b"),
                    l("klippen", "out", "x"),
                    l("summe2", "out", "in"),
                    l("zufall", "out", "y"),
                ],
            };
            c.dimensions.push(crate::dimension::DimDef {
                id: "formelwelt".into(),
                template: "overworld".into(),
                terrain_mode: "nodes".into(),
                graph: graph.clone(),
                builder_graph: graph,
                min_y: -32,
                max_y: 256,
                biome_mode: "own".into(),
                biomes: vec![crate::dimension::DimBiome { id: "wiese".into(), base: "plains".into(), ..Default::default() }],
                ores: vec![crate::dimension::DimOre {
                    block: "ruby_ore".into(),
                    size: 8,
                    count: 6.0,
                    min_y: -30,
                    max_y: 40,
                    distribution: "triangle".into(),
                    hidden: true,
                    biomes: vec!["wiese".into()],
                    extra: vec![crate::dimension::DimOreTarget { target: "minecraft:andesite".into(), ore: "".into() }],
                    ..Default::default()
                }, crate::dimension::DimOre { block: "minecraft:gold_ore".into(), size: 6, count: 2.0, min_y: -30, max_y: 30, distribution: "bottom".into(), ..Default::default() },
                   crate::dimension::DimOre { block: "minecraft:coal_ore".into(), size: 6, count: 2.0, min_y: 0, max_y: 100, distribution: "top".into(), disabled: true, ..Default::default() }],
                islands: true,
                islands_min_y: 160,
                islands_max_y: 220,
                islands_size_min: 20,
                islands_size_max: 60,
                islands_thickness: 12,
                islands_rough: 0.5,
                islands_top: "minecraft:grass_block".into(),
                islands_waterfalls: true,
                fluid: "water".into(),
                sea_level: 63,
                ..Default::default()
            });
        }
        c.structures.push(crate::structures::StructDef {
            id: "ruine".into(),
            name_en: "Ruin".into(),
            pieces: vec![
                crate::structures::StructPiece { template: "ruine".into(), pool: "".into(), weight: 1 },
                crate::structures::StructPiece { template: "ruine/turm".into(), pool: "ruine/teile".into(), weight: 2 },
            ],
            overworld: true,
            biomes: vec!["plains".into(), "minecraft:desert".into()],
            placement: "surface".into(),
            spacing: 24,
            separation: 8,
            depth: 3,
            ..Default::default()
        });
        c.structures.push(crate::structures::StructDef { id: "hoehle".into(), pieces: vec![crate::structures::StructPiece { template: "hoehle".into(), ..Default::default() }], placement: "underground".into(), y: -20, spacing: 40, separation: 10, depth: 1, adapt: "none".into(), ..Default::default() });
        {
            let tdir = crate::structures::template_dir(&dir, &p.mod_id);
            std::fs::create_dir_all(tdir.join("ruine")).unwrap();
            for n in ["ruine.nbt", "ruine/turm.nbt", "hoehle.nbt"] {
                std::fs::write(tdir.join(n), crate::structures::sample_nbt()).unwrap();
            }
        }
        if let Some(d) = c.dimensions.iter_mut().find(|d| d.id == "inselwelt") {
            d.structures.push("#ruine".into());
            d.structures.push("#hoehle".into());
        }
        for t in ["nether", "end", "floating", "caves", "flat", "void", "amplified"] {
            c.dimensions.push(crate::dimension::DimDef { id: format!("welt_{t}"), template: t.into(), biome_mode: if t == "end" || t == "caves" { "own".into() } else { "vanilla".into() }, fluid: if t == "nether" { "lava".into() } else { "water".into() }, sea_level: 32, ..Default::default() });
        }
        c.dimensions.push(crate::dimension::DimDef { id: "lavawelt".into(), top_block: "#minecraft:soul_fire_base_blocks".into(), fluid: "lava".into(), biome: "minecraft:desert".into(), time: "night".into(), sky: "nether".into(), sea_level: 40, ..Default::default() });
        // Blueprint mit allen Knoten
        {
            use crate::blueprint::{BpLink, BpNode, Blueprint, EVENT_KINDS};
            let node = |id: &str, kind: &str, props: &[(&str, &str)]| BpNode {
                id: id.into(),
                kind: kind.into(),
                x: 0.0,
                y: 0.0,
                props: props.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect(),
            };
            let link = |a: &str, o: &str, b: &str| BpLink { from: a.into(), out: o.into(), to: b.into(), ..Default::default() };
            let actions: Vec<(&str, Vec<(&str, &str)>)> = vec![
                ("message", vec![("text", "Hallo {player} \"!\""), ("to", "all")]),
                ("message", vec![("text", "Nur du")]),
                ("actionbar", vec![("text", "Aktionsleiste")]),
                ("title", vec![("text", "Willkommen \"hier\"")]),
                ("command", vec![("command", "/say hi")]),
                ("weather", vec![("weather", "thunder"), ("seconds", "60")]),
                ("time", vec![("time", "night")]),
                ("summon", vec![("entity", "crystal_cow"), ("count", "2")]),
                ("lightning", vec![]),
                ("setblock", vec![("block", "ruby_block"), ("dy", "-1")]),
                ("particle", vec![("particle", "minecraft:flame"), ("count", "30")]),
                ("teleport", vec![("dy", "5")]),
                ("give", vec![("item", "ruby"), ("count", "3")]),
                ("effect", vec![("effect", "speed"), ("seconds", "5"), ("level", "2")]),
                ("clear_effects", vec![]),
                ("sound", vec![("sound", "minecraft:entity.player.levelup")]),
                ("explode", vec![("power", "1.5")]),
                ("fire", vec![("seconds", "3"), ("who", "target")]),
                ("heal", vec![("amount", "4")]),
                ("damage", vec![("amount", "1"), ("who", "target")]),
                ("launch", vec![("strength", "2")]),
                ("xp", vec![("amount", "5")]),
                ("gamemode", vec![("mode", "adventure")]),
                ("difficulty", vec![("difficulty", "hard")]),
                ("clear_inventory", vec![]),
                ("kill", vec![("who", "target")]),
                ("title", vec![("text", "Alle"), ("subtitle", "Untertitel"), ("to", "all")]),
                ("var_set", vec![("var", "Punkte"), ("op", "add"), ("value", "2")]),
                ("var_set", vec![("var", "runde"), ("scope", "global"), ("op", "random"), ("value", "10")]),
                ("var_show", vec![("var", "Punkte")]),
                ("var_hide", vec![]),
                ("message", vec![("text", "Du hast {var:punkte} Punkte, Runde {global:runde} {unbekannt}")]),
                ("remove_item", vec![("item", "ruby"), ("count", "2")]),
                ("drop_item", vec![("item", "minecraft:apple"), ("count", "3")]),
                ("fill", vec![("block", "minecraft:glass"), ("radius", "2"), ("dy", "-1"), ("height", "1")]),
                ("bossbar", vec![("text", "Boss \"X\""), ("color", "red"), ("progress", "40"), ("seconds", "5"), ("to", "all")]),
                ("firework", vec![]),
                ("spawnpoint", vec![]),
                ("feed", vec![]),
                ("enchant", vec![("enchant", "sharpness"), ("level", "2")]),
                ("travel", vec![("dim", "traumland"), ("mode", "toggle")]),
                ("var_math", vec![("var", "punkte"), ("op", "mul"), ("src", "var"), ("var2", "runde"), ("scope2", "global")]),
                ("var_math", vec![("var", "punkte"), ("op", "div"), ("value", "0")]),
                ("random_tp", vec![("radius", "20")]),
                ("set_name", vec![("text", "Bello {player}")]),
                ("place_structure", vec![("structure", "minecraft:igloo")]),
                ("equip", vec![("item", "minecraft:diamond_helmet"), ("slot", "head")]),
                ("call", vec![("fn", "Belohnung geben")]),
            ];
            let conds = [
                ("chance", "30"), ("sneaking", ""), ("raining", ""), ("thundering", ""), ("day", ""), ("night", ""), ("creative", ""),
                ("holding", "ruby"), ("health_below", "5"), ("dimension", "nether"), ("block_below", "stone"), ("message_contains", "hallo"),
                ("var", "3"), ("has_item", "ruby"), ("level_at_least", "5"), ("in_water", ""), ("on_fire", ""), ("is_player_target", ""),
                ("players_online", "2"), ("y_above", "100"), ("y_below", "0"), ("on_ground", ""), ("is_sprinting", ""), ("full_health", ""),
            ];
            let mut nodes = vec![];
            let mut links = vec![];
            for (ei, ev) in EVENT_KINDS.iter().enumerate() {
                let target = match *ev {
                    "ev_click_block" | "ev_break" | "ev_place" | "ev_left_click_block" => "ruby_block",
                    "ev_click_item" | "ev_use" | "ev_craft" | "ev_pickup" | "ev_toss" => "ruby",
                    "ev_click_entity" => "minecraft:cow",
                    "ev_hurt" | "ev_kill" => "minecraft:zombie",
                    _ => "",
                };
                let e = format!("e{ei}");
                nodes.push(node(&e, ev, &[("target", target), ("seconds", "30"), ("command", "/Anvil-Test"), ("fn", "Belohnung geben")]));
                let (cond, val) = conds[ei % conds.len()];
                let iff = format!("if{ei}");
                nodes.push(node(&iff, "if", &[("cond", cond), ("value", val), ("var", "punkte"), ("cmp", "ge")]));
                links.push(link(&e, "next", &iff));
                let cancel = format!("c{ei}");
                nodes.push(node(&cancel, "cancel", &[]));
                links.push(link(&iff, "false", &cancel));
                let rep = format!("r{ei}");
                nodes.push(node(&rep, "repeat", &[("times", "2")]));
                links.push(link(&iff, "true", &rep));
                let del = format!("d{ei}");
                nodes.push(node(&del, "delay", &[("seconds", "1.5")]));
                links.push(link(&rep, "done", &del));
                let mut prev = (rep.clone(), "body".to_string());
                for (ai, (kind, props)) in actions.iter().enumerate() {
                    if ai == actions.len() / 2 {
                        prev = (del.clone(), "next".to_string());
                    }
                    let id = format!("a{ei}_{ai}");
                    nodes.push(node(&id, kind, props));
                    links.push(link(&prev.0, &prev.1, &id));
                    prev = (id, "next".into());
                }
            }
            c.blueprints.push(Blueprint { name: "Alles".into(), enabled: true, nodes, links, ..Default::default() });
            // Logik: UND/ODER/NICHT, Schleifen, Funktion
            let nodes = vec![
                node("e", "ev_break", &[]),
                node("if", "if", &[("cond", "sneaking"), ("not", "not"), ("join", "or"), ("b_cond", "var"), ("b_var", "punkte"), ("b_cmp", "lt"), ("b_value", "3")]),
                node("w", "while", &[("cond", "var"), ("var", "punkte"), ("cmp", "lt"), ("value", "5"), ("max", "10")]),
                node("w1", "var_set", &[("var", "punkte"), ("op", "add"), ("value", "1")]),
                node("fp", "for_players", &[("range", "radius"), ("radius", "32")]),
                node("fp1", "message", &[("text", "Hallo {player}")]),
                node("fp2", "delay", &[("seconds", "1")]),
                node("fp3", "heal", &[("amount", "2")]),
                node("fe", "for_entities", &[("radius", "8"), ("entity", "minecraft:zombie")]),
                node("fe1", "fire", &[("who", "target"), ("seconds", "2")]),
                node("fe2", "stop", &[]),
                node("st", "stop", &[]),
                node("f", "ev_function", &[("fn", "Belohnung geben")]),
                node("f1", "give", &[("item", "minecraft:emerald")]),
            ];
            let links = vec![
                link("e", "next", "if"),
                link("if", "true", "w"),
                link("w", "body", "w1"),
                link("w", "done", "fp"),
                link("fp", "body", "fp1"),
                link("fp1", "next", "fp2"),
                link("fp2", "next", "fp3"),
                link("fp", "done", "fe"),
                link("fe", "body", "fe1"),
                link("fe1", "next", "fe2"),
                link("if", "false", "st"),
                link("f", "next", "f1"),
            ];
            c.blueprints.push(Blueprint { name: "Logik".into(), enabled: true, nodes, links, ..Default::default() });
            // Neue Knoten (dev.44): Zufall, Abklingzeit, Einmal, Inventar-/Text-/Dimensions-Werte
            let pin = |a: &str, b: &str, key: &str| BpLink { from: a.into(), out: "value".into(), to: b.into(), pin: key.into() };
            let nodes = vec![
                node("e", "ev_chat", &[]),
                node("ch", "chance", &[("percent", "50")]),
                node("cnt", "val_count_item", &[("item", "ruby")]),
                node("cl", "val_clamp", &[("min", "0"), ("max", "100")]),
                node("cd", "cooldown", &[("seconds", "3"), ("per", "player")]),
                node("cd2", "cooldown", &[("seconds", "1.5"), ("per", "all")]),
                node("on", "once", &[("key", "Willkommen 1")]),
                node("iff", "if", &[]),
                node("hi", "val_has_item", &[("item", "minecraft:diamond")]),
                node("hold", "val_holding", &[("item", "ruby")]),
                node("tag", "val_has_tag", &[("tag", "vip")]),
                node("or1", "val_or", &[]),
                node("and1", "val_and", &[]),
                node("pn", "val_player_name", &[]),
                node("j", "val_join", &[("b", " schreibt")]),
                node("m1", "message", &[]),
                node("m2", "message", &[("text", "Warte noch")]),
                node("m3", "message", &[("text", "Schon gesehen")]),
                node("ct", "val_contains", &[("a", "{message}"), ("b", "hallo")]),
                node("dim", "val_in_dim", &[("dim", "traumland")]),
                node("dim2", "val_in_dim", &[("dim", "minecraft:the_nether")]),
                node("or2", "val_or", &[]),
                node("or3", "val_or", &[]),
                node("if2", "if", &[]),
                node("m4", "message", &[("text", "Hallo zurück")]),
            ];
            let links = vec![
                link("e", "next", "ch"),
                pin("cl", "ch", "percent"),
                pin("cnt", "cl", "in"),
                pin("cnt", "hi", "count"),
                link("ch", "true", "cd"),
                link("ch", "false", "cd2"),
                link("cd", "next", "on"),
                link("cd", "wait", "m2"),
                link("cd2", "next", "m4"),
                link("on", "next", "iff"),
                link("on", "again", "m3"),
                pin("and1", "iff", "ifcond"),
                pin("hi", "and1", "a"),
                pin("or1", "and1", "b"),
                pin("hold", "or1", "a"),
                pin("tag", "or1", "b"),
                link("iff", "true", "m1"),
                pin("j", "m1", "text"),
                pin("pn", "j", "a"),
                link("iff", "next", "if2"),
                pin("or2", "if2", "ifcond"),
                pin("ct", "or2", "a"),
                pin("or3", "or2", "b"),
                pin("dim", "or3", "a"),
                pin("dim2", "or3", "b"),
            ];
            c.blueprints.push(Blueprint { name: "Neue Knoten".into(), enabled: true, nodes, links, ..Default::default() });
            // Variablen aller Arten und Gültigkeiten + neue Aktionen
            use crate::blueprint::VarDef;
            for (name, kind, scope, def) in [
                ("leben", "number", "player", "3"),
                ("aktiv", "logic", "world", "false"),
                ("gruss", "text", "session", "Hallo"),
                ("lieblingsitem", "item", "player_life", "minecraft:apple"),
                ("bauklotz", "block", "world", "minecraft:stone"),
                ("blick", "direction", "player", ""),
                ("heimat", "position", "player", "0 80 0"),
            ] {
                c.variables.push(VarDef { name: name.into(), kind: kind.into(), scope: scope.into(), default: def.into(), desc: String::new() });
            }
            let steps: Vec<(&str, Vec<(&str, &str)>)> = vec![
                ("var_set", vec![("var", "leben"), ("op", "add"), ("src", "game"), ("game", "health")]),
                ("var_set", vec![("var", "leben"), ("op", "mul"), ("src", "var"), ("var2", "leben")]),
                ("var_set", vec![("var", "aktiv"), ("op", "toggle")]),
                ("var_set", vec![("var", "aktiv"), ("value", "true")]),
                ("var_set", vec![("var", "gruss"), ("value", "Hi {player}, du hast {var:leben} Leben")]),
                ("var_set", vec![("var", "lieblingsitem"), ("src", "game"), ("game", "held_item")]),
                ("var_set", vec![("var", "bauklotz"), ("src", "game"), ("game", "block_below")]),
                ("var_set", vec![("var", "blick"), ("src", "game"), ("game", "look")]),
                ("var_set", vec![("var", "heimat"), ("src", "game"), ("game", "player_pos")]),
                ("var_set", vec![("var", "gruss"), ("src", "game"), ("game", "dimension")]),
                ("var_show", vec![("var", "leben")]),
                ("set_health", vec![("amount", "10")]),
                ("set_food", vec![("amount", "15")]),
                ("fly", vec![("on", "true")]),
                ("xp_level", vec![("amount", "5")]),
                ("attribute", vec![("attr", "scale"), ("value", "1.5")]),
                ("attribute", vec![("attr", "speed"), ("value", "0.2")]),
                ("attribute_reset", vec![]),
                ("tag_add", vec![("tag", "held")]),
                ("tag_remove", vec![("tag", "held")]),
                ("repair", vec![]),
                ("glow", vec![("on", "true"), ("who", "target")]),
                ("invisible", vec![("on", "false")]),
                ("freeze", vec![("on", "true")]),
                ("knockback", vec![("strength", "2")]),
                ("extinguish", vec![]),
                ("break_block", vec![("where", "below"), ("drops", "true")]),
                ("gamerule", vec![("rule", "keepInventory"), ("value", "true")]),
                ("worldborder", vec![("size", "5000")]),
                ("time_add", vec![("ticks", "100")]),
                ("xp_orb", vec![("amount", "20")]),
                ("log", vec![("text", "Variable gruss = {var:gruss}")]),
                ("command", vec![("command", "say {var:gruss} {player}")]),
                ("tp_var", vec![("var", "heimat")]),
                ("give_var", vec![("var", "lieblingsitem"), ("count", "2")]),
                ("setblock_var", vec![("var", "bauklotz"), ("at", "var"), ("pos", "heimat")]),
                ("summon_at_var", vec![("entity", "minecraft:pig"), ("var", "heimat")]),
                ("remove_entity", vec![]),
                ("energy_add", vec![("amount", "500"), ("where", "below")]),
                ("energy_take", vec![("amount", "100")]),
                ("var_set", vec![("var", "leben"), ("src", "game"), ("game", "block_energy")]),
                ("kick", vec![("text", "Tschüss {player}")]),
            ];
            let mut nodes = vec![node("e", "ev_jump", &[])];
            let mut links = vec![];
            let mut prev = "e".to_string();
            for (i, (kind, props)) in steps.iter().enumerate() {
                let id = format!("v{i}");
                nodes.push(node(&id, kind, props));
                links.push(link(&prev, "next", &id));
                prev = id;
            }
            // Bedingungen je Variablenart
            for (i, (cond, extra)) in [
                ("var", vec![("var", "leben"), ("cmp", "ge"), ("value", "2")]),
                ("var", vec![("var", "aktiv"), ("value", "true")]),
                ("var", vec![("var", "gruss"), ("cmp", "contains"), ("value", "hi")]),
                ("var", vec![("var", "lieblingsitem"), ("value", "minecraft:apple")]),
                ("var", vec![("var", "blick"), ("cmp", "ne"), ("value", "north")]),
                ("has_tag", vec![("value", "held")]),
                ("biome", vec![("value", "plains")]),
                ("dark", vec![("value", "7")]),
                ("entity_is", vec![("value", "minecraft:zombie")]),
                ("flying", vec![]),
                ("is_baby", vec![]),
                ("holding_any", vec![]),
                ("energy_at_least", vec![("value", "1000")]),
                ("block_in_tag", vec![("value", "minecraft:logs")]),
                ("event_block_in_tag", vec![("value", "#edelsteinbloecke")]),
                ("holding_tag", vec![("value", "edelsteine")]),
                ("target_in_tag", vec![("value", "minecraft:undead")]),
            ]
            .into_iter()
            .enumerate()
            {
                let mut props = vec![("cond", cond)];
                props.extend(extra);
                let id = format!("c{i}");
                nodes.push(node(&id, "if", &props));
                links.push(link(&prev, "next", &id));
                let m = format!("cm{i}");
                nodes.push(node(&m, "message", &[("text", "ok {global:aktiv}")]));
                links.push(link(&id, "true", &m));
                prev = id;
            }
            // Oberflächen: Maschine mit allen Elementen + Bedienfeld per Blueprint
            use crate::gui::{GuiDef, GuiEl};
            let el = |kind: &str, x: i32, y: i32, w: i32, h: i32| GuiEl { kind: kind.into(), x, y, w, h, ..Default::default() };
            c.guis.push(GuiDef {
                id: "presse".into(),
                name_en: "Ruby Press".into(),
                width: 176,
                height: 166,
                show_title: true,
                elements: vec![
                    el("slot_in", 55, 16, 18, 18),
                    el("slot_fuel", 55, 52, 18, 18),
                    el("slot_out", 111, 31, 26, 26),
                    el("arrow", 79, 34, 24, 17),
                    el("flame", 56, 36, 14, 14),
                    GuiEl { var: "leben".into(), max: 20.0, ..el("energy", 10, 16, 12, 52) },
                    GuiEl { var: "gruss".into(), ..el("tank", 150, 16, 16, 52) },
                    el("player_inv", 7, 83, 162, 76),
                ],
                ..Default::default()
            });
            c.guis.push(GuiDef {
                id: "bedienfeld".into(),
                width: 200,
                height: 120,
                style: "dark".into(),
                elements: vec![
                    GuiEl { text: "Steuerung \"A\"".into(), color: "#ffffff".into(), ..el("text", 10, 8, 100, 10) },
                    GuiEl { text: "Start".into(), action: "Belohnung geben".into(), ..el("button", 10, 24, 80, 20) },
                    GuiEl { text: "Licht".into(), var: "aktiv".into(), ..el("switch", 100, 24, 90, 20) },
                    GuiEl { text: "Punkte: ".into(), var: "leben".into(), ..el("value", 10, 52, 100, 10) },
                    GuiEl { color: "#335577".into(), ..el("panel", 10, 66, 180, 44) },
                    GuiEl { item: "minecraft:diamond".into(), ..el("item", 20, 80, 16, 16) },
                    GuiEl { text: "Unbekannt".into(), ..el("button", 100, 80, 60, 20) },
                ],
                ..Default::default()
            });
            c.guis.push(GuiDef {
                id: "generator_gui".into(),
                width: 176,
                height: 166,
                show_title: true,
                elements: vec![
                    el("slot_fuel", 79, 52, 18, 18),
                    el("flame", 81, 34, 14, 14),
                    GuiEl { var: "@fe".into(), ..el("energy", 150, 16, 12, 54) },
                    GuiEl { var: "@fe".into(), text: "Strom: ".into(), ..el("value", 8, 20, 100, 9) },
                    el("player_inv", 7, 83, 162, 76),
                ],
                ..Default::default()
            });
            c.guis.push(GuiDef { id: "Ungültig!".into(), ..Default::default() });
            nodes.push(node("og", "open_gui", &[("gui", "bedienfeld")]));
            links.push(link(&prev, "next", "og"));
            nodes.push(node("og2", "open_gui", &[("gui", "gibtsnicht")]));
            links.push(link("og", "next", "og2"));
            nodes.push(node("cg", "close_gui", &[]));
            links.push(link("og2", "next", "cg"));
            c.blueprints.push(Blueprint { name: "Variablen".into(), enabled: true, nodes, links, ..Default::default() });
            // Blöcke mit Fähigkeiten + Blueprint mit Block-Knoten und Werte-Verbindungen
            {
                use crate::abilities::Ability;
                let ab = |kind: &str, props: &[(&str, &str)]| Ability { kind: kind.into(), props: props.iter().map(|(k, v)| (k.to_string(), v.to_string())).collect() };
                c.blocks.push(BlockDef { id: "ab_solar".into(), abilities: vec![ab("energy", &[("capacity", "20000"), ("in", "0"), ("out", "100")]), ab("tick", &[("ticks", "20")]), ab("active", &[]), ab("light", &[("when", "active"), ("level", "7")]), ab("gui", &[("gui", "generator_gui")])], ..Default::default() });
                c.blocks.push(BlockDef { id: "ab_generator".into(), abilities: vec![ab("energy", &[("sides", "nobbbb")]), ab("inventory", &[("slots", "1")]), ab("tick", &[]), ab("facing", &[]), ab("active", &[])], ..Default::default() });
                c.blocks.push(BlockDef { id: "ab_battery".into(), abilities: vec![ab("energy", &[("capacity", "100000"), ("in", "500"), ("out", "500"), ("sides", "oiiiii")]), ab("facing", &[("mode", "all")]), ab("redstone", &[("emit", "true")])], ..Default::default() });
                c.blocks.push(BlockDef { id: "ab_cable".into(), abilities: vec![ab("energy", &[("capacity", "1000")]), ab("connect", &[("to", "energy")])], ..Default::default() });
                c.blocks.push(BlockDef { id: "ab_chest".into(), abilities: vec![ab("inventory", &[("slots", "27")])], ..Default::default() });
                c.blocks.push(BlockDef {
                    id: "ab_machine".into(),
                    model: vec![cub([0.0, 0.0, 0.0], [16.0, 12.0, 16.0], "")],
                    abilities: vec![ab("energy", &[]), ab("recipes", &[("use", "10")]), ab("facing", &[]), ab("active", &[])],
                    machine: MachineDef { recipes: vec![MachineRecipe { input: "#minecraft:logs".into(), output: "minecraft:charcoal".into(), output_count: 2, ..Default::default() }], ..Default::default() },
                    ..Default::default()
                });
                c.blocks.push(BlockDef { id: "ab_furnace".into(), abilities: vec![ab("recipes", &[("fuel", "true")])], machine: MachineDef { recipes: vec![MachineRecipe { input: "minecraft:cobblestone".into(), output: "minecraft:stone".into(), ..Default::default() }], ..Default::default() }, ..Default::default() });
                let nodes = vec![
                    node("t", "ev_block_tick", &[("target", "ab_solar")]),
                    node("day", "val_blk_day", &[]),
                    node("sky", "val_blk_sky", &[]),
                    node("and", "val_and", &[]),
                    node("if", "if", &[]),
                    node("light", "val_blk_light", &[]),
                    node("mul", "val_math", &[("op", "mul"), ("b", "2")]),
                    node("gen", "blk_energy_gen", &[]),
                    node("push", "blk_energy_push", &[("amount", "100"), ("side", "front")]),
                    node("on", "blk_lit", &[("value", "true")]),
                    node("off", "blk_lit", &[("value", "false")]),
                    node("u", "ev_block_use", &[("target", "ab_generator")]),
                    node("burn", "val_blk_burn", &[("slot", "1")]),
                    node("cmp", "val_compare", &[("cmp", "gt"), ("b", "0")]),
                    node("if2", "if", &[]),
                    node("take", "blk_slot_take", &[("slot", "1"), ("count", "1")]),
                    node("var", "blk_var_set", &[("name", "brennzeit"), ("op", "add")]),
                    node("use", "blk_energy_use", &[("amount", "5")]),
                    node("msg", "message", &[]),
                    node("join", "val_join", &[("a", "Strom: ")]),
                    node("fe", "val_blk_energy", &[]),
                    node("r", "ev_block_redstone", &[]),
                    node("rs", "val_blk_redstone", &[]),
                    node("sig", "blk_signal", &[]),
                    node("put", "blk_slot_put", &[("slot", "1"), ("item", "minecraft:coal"), ("count", "2")]),
                    node("bv", "val_blk_var", &[("name", "brennzeit")]),
                    node("rnd", "val_random", &[("min", "1"), ("max", "5")]),
                    node("rd", "val_round", &[("mode", "floor")]),
                    node("not", "val_not", &[]),
                    node("or", "val_or", &[]),
                    node("g", "val_game", &[("game", "time")]),
                    node("vs", "var_set", &[("var", "punkte"), ("op", "set")]),
                ];
                let pin = |a: &str, b: &str, key: &str| BpLink { from: a.into(), out: "value".into(), to: b.into(), pin: key.into() };
                let links = vec![
                    link("t", "next", "if"),
                    pin("day", "and", "a"),
                    pin("sky", "and", "b"),
                    pin("and", "if", "ifcond"),
                    link("if", "true", "gen"),
                    pin("light", "mul", "a"),
                    pin("mul", "gen", "amount"),
                    link("gen", "next", "push"),
                    link("push", "next", "on"),
                    link("if", "false", "off"),
                    link("u", "next", "if2"),
                    pin("burn", "cmp", "a"),
                    pin("cmp", "if2", "ifcond"),
                    link("if2", "true", "take"),
                    link("take", "ok", "var"),
                    pin("burn", "var", "value"),
                    link("if2", "false", "use"),
                    link("use", "fail", "msg"),
                    pin("fe", "join", "b"),
                    pin("join", "msg", "text"),
                    link("r", "next", "sig"),
                    pin("rs", "sig", "power"),
                    link("sig", "next", "put"),
                    pin("rnd", "rd", "in"),
                    pin("rd", "put", "count"),
                    link("put", "next", "vs"),
                    pin("bv", "vs", "value"),
                    pin("not", "or", "a"),
                    pin("g", "or", "b"),
                ];
                c.blueprints.push(Blueprint { name: "Block-Logik".into(), enabled: true, nodes, links, ..Default::default() });
            }
            // Plugin „Mehr Blueprint-Knoten“ aus dem Repo (plugins/bp-extras)
            {
                let pl = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../plugins");
                crate::plugins::set_for_test(&[pl.join("bp-extras"), pl.join("quest-book")]);
                use crate::abilities::Ability;
                c.blocks.push(BlockDef { id: "ab_aura".into(), abilities: vec![Ability { kind: "bp-extras:particle_aura".into(), props: [("particle".to_string(), "HEART".to_string())].into() }], ..Default::default() });
                let nodes = vec![
                    node("e", "ev_join", &[]),
                    node("ring", "bp-extras:particle_ring", &[("particle", "FLAME"), ("radius", "3")]),
                    node("sp", "bp-extras:particle_spiral", &[]),
                    node("l", "bp-extras:launch", &[("power", "1")]),
                    node("x", "bp-extras:safe_explosion", &[]),
                    node("rh", "bp-extras:repair_hand", &[]),
                    node("rt", "bp-extras:random_teleport", &[]),
                    node("ha", "bp-extras:heal_area", &[]),
                    node("if", "if", &[]),
                    node("w", "bp-extras:in_water", &[]),
                    node("bi", "bp-extras:biome_is", &[]),
                    node("or", "val_or", &[]),
                    node("mp", "bp-extras:moon_phase", &[]),
                    node("po", "bp-extras:players_online", &[]),
                    node("dc", "bp-extras:distance_center", &[]),
                    node("add", "val_math", &[("op", "add")]),
                ];
                let pin = |a: &str, b: &str, key: &str| BpLink { from: a.into(), out: "value".into(), to: b.into(), pin: key.into() };
                let links = vec![
                    link("e", "next", "ring"),
                    link("ring", "next", "sp"),
                    link("sp", "next", "l"),
                    link("l", "next", "x"),
                    link("x", "next", "rh"),
                    link("rh", "next", "rt"),
                    link("rt", "next", "if"),
                    pin("w", "or", "a"),
                    pin("bi", "or", "b"),
                    pin("or", "if", "ifcond"),
                    link("if", "true", "ha"),
                    pin("mp", "add", "a"),
                    pin("po", "add", "b"),
                    pin("add", "ring", "count"),
                    pin("dc", "rt", "radius"),
                ];
                c.blueprints.push(Blueprint { name: "Plugin-Knoten".into(), enabled: true, nodes, links, ..Default::default() });
                // Plugin „Quest-Buch“: Quests im Editor + Blueprint mit Ereignis und Knoten
                c.plugin_data.insert(
                    "quest-book".into(),
                    json!({ "quests": [
                        { "id": "first", "title": "First Steps", "chapter": "Start", "icon": "minecraft:book", "description": "Bring dirt and beat zombies.", "requires": [],
                          "tasks": [{ "type": "give", "item": "minecraft:dirt", "count": "4" }, { "type": "kill", "entity": "minecraft:zombie", "count": "2" },
                                    { "type": "break", "block": "minecraft:stone", "count": "3" }, { "type": "have", "item": format!("{}:ruby", p.mod_id), "count": "1" }],
                          "rewards": [{ "type": "item", "item": "minecraft:diamond", "count": "2" }, { "type": "xp", "count": "10" }, { "type": "command", "command": "/say done" }],
                          "claim": "true", "notify": "true" },
                        { "id": "second", "title": "Travel", "chapter": "World", "icon": "", "requires": ["first"],
                          "tasks": [{ "type": "dimension", "dimension": "minecraft:the_nether" }, { "type": "biome", "biome": "minecraft:desert" }, { "type": "place", "block": "minecraft:torch", "count": "5" }],
                          "rewards": [], "claim": "false", "repeatable": "true", "hidden": "true" }
                    ] }),
                );
                let nodes = vec![
                    node("qe", "quest-book:quest_done", &[("quest", "first")]),
                    node("qa", "quest-book:quest_done", &[]),
                    node("un", "quest-book:unlock", &[("quest", "second")]),
                    node("pr", "quest-book:progress", &[("quest", "second"), ("task", "3"), ("amount", "2")]),
                    node("if", "if", &[]),
                    node("isd", "quest-book:is_done", &[("quest", "first")]),
                    node("cp", "quest-book:complete", &[("quest", "second")]),
                    node("rs", "quest-book:reset", &[("quest", "second")]),
                    node("ob", "quest-book:open_book", &[]),
                    node("act", "quest-book:is_active", &[("quest", "second")]),
                    node("cnt", "quest-book:done_count", &[]),
                ];
                let links = vec![
                    link("qe", "next", "un"),
                    link("un", "next", "pr"),
                    link("pr", "next", "if"),
                    pin("isd", "if", "ifcond"),
                    link("if", "true", "cp"),
                    link("cp", "next", "rs"),
                    link("qa", "next", "ob"),
                    pin("cnt", "pr", "amount"),
                ];
                c.blueprints.push(Blueprint { name: "Quests".into(), enabled: true, nodes, links, ..Default::default() });
            }
            // Tags: eigene + Minecraft-Tags ergänzen (auch doppelt zu Anvils eigenen Einträgen)
            for (registry, id, values) in [
                ("item", format!("{}:edelsteine", p.mod_id), vec!["ruby".to_string(), "minecraft:diamond".into(), "#minecraft:coals".into()]),
                ("block", format!("{}:edelsteinbloecke", p.mod_id), vec!["ruby_block".to_string()]),
                ("block", "minecraft:mineable/pickaxe".to_string(), vec![format!("{}:ruby_block", p.mod_id), "minecraft:dirt".into()]),
                ("block", "minecraft:beacon_base_blocks".to_string(), vec![format!("{}:ruby_block", p.mod_id)]),
                ("item", "minecraft:piglin_loved".to_string(), vec![format!("{}:ruby", p.mod_id)]),
                ("entity_type", "minecraft:undead".to_string(), vec![]),
                ("worldgen/biome", "c:is_hot".to_string(), vec!["minecraft:desert".to_string()]),
                ("block", "../boese".to_string(), vec!["x".to_string()]),
            ] {
                c.tags.push(TagDef { registry: registry.into(), id, values, desc: String::new() });
            }
        }
        for (i, model) in ["cow", "pig", "chicken", "zombie", "spider", "creeper"].iter().enumerate() {
            c.mobs.push(MobDef {
                id: format!("crystal_{model}"),
                name_de: format!("Kristall-{model}"),
                model: model.to_string(),
                drop: if i % 2 == 0 { format!("{}:ruby", p.mod_id) } else { String::new() },
                biomes: ["plains", "forest", "overworld", "desert", "nether", "snowy"][i].into(),
                spawn: i != 5,
                ..Default::default()
            });
        }
        let reg = generate(&p, &mut c).unwrap();
        println!("{}", std::fs::read_to_string(dir.join("src/main/java").join(p.package.replace('.', "/")).join("anvil/AnvilContent.java")).unwrap());
        assert!(reg == "added" || reg == "ok", "{reg}");
        let assets = dir.join(format!("src/main/resources/assets/{}", p.mod_id));
        let m: Value = serde_json::from_str(&std::fs::read_to_string(assets.join("models/block/ruby_block.json")).unwrap()).unwrap();
        assert_eq!(m["parent"], "minecraft:block/cube");
        assert_eq!(m["textures"]["up"], format!("{}:block/lib/rubin_oben", p.mod_id));
        assert_eq!(m["textures"]["east"], format!("{}:block/ruby_block", p.mod_id));
        let stairs: Value = serde_json::from_str(&std::fs::read_to_string(assets.join("models/block/ruby_block_stairs.json")).unwrap()).unwrap();
        assert_eq!(stairs["textures"]["top"], format!("{}:block/lib/rubin_oben", p.mod_id));
        assert!(assets.join("textures/block/lib/glut.png.mcmeta").exists());
        assert!(std::fs::read_to_string(assets.join("models/item/ruby.json")).unwrap().contains("block/lib/glut"));
        let data = dir.join("src/main/resources/data");
        if c.tags.iter().any(|t| t.id.ends_with(":edelsteine")) {
            let gems: Value = serde_json::from_str(&std::fs::read_to_string(data.join(format!("{}/tags/item/edelsteine.json", p.mod_id))).unwrap()).unwrap();
            assert_eq!(gems["values"].as_array().unwrap().len(), 3);
            let pick = std::fs::read_to_string(data.join("minecraft/tags/block/mineable/pickaxe.json")).unwrap();
            assert_eq!(pick.matches(&format!("{}:ruby_block\"", p.mod_id)).count(), 1, "{pick}");
            assert!(pick.contains("minecraft:dirt"));
            // Ergänzung wieder entfernen → Anvils eigener Eintrag bleibt
            c.tags.retain(|t| t.id != "minecraft:mineable/pickaxe" && t.id != "minecraft:piglin_loved");
            generate(&p, &mut c).unwrap();
            let pick = std::fs::read_to_string(data.join("minecraft/tags/block/mineable/pickaxe.json")).unwrap();
            assert!(!pick.contains("minecraft:dirt"), "{pick}");
            assert!(pick.contains(&format!("{}:ruby_block", p.mod_id)), "{pick}");
            assert!(!data.join("minecraft/tags/item/piglin_loved.json").exists());
        }
        // Zweiter Lauf ohne Glas: Aufräumen prüfen
        c.blocks.retain(|b| b.id != "dream_glass");
        generate(&p, &mut c).unwrap();
        assert!(!dir.join(format!("src/main/resources/assets/{}/blockstates/dream_glass.json", p.mod_id)).exists());
        assert_eq!(generate(&p, &mut c).unwrap(), "ok");
    }

    #[test]
    fn stairs_states_complete() {
        let v = stairs_blockstate("m:block/s");
        assert_eq!(v["variants"].as_object().unwrap().len(), 40);
        assert_eq!(v["variants"]["facing=east,half=bottom,shape=inner_left"]["y"], json!(270));
        assert_eq!(v["variants"]["facing=east,half=top,shape=outer_right"]["y"], json!(90));
        assert_eq!(v["variants"]["facing=north,half=bottom,shape=straight"]["y"], json!(270));
    }

    #[test]
    fn png_is_valid() {
        let png = armor_placeholder("ruby");
        assert!(png.starts_with(&[0x89, b'P', b'N', b'G']));
        assert!(png.len() > 50);
    }
}
