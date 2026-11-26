# DM Tool – Prototyp

Klickbarer Prototyp zum Verfeinern der Ideen aus `docs/01-brainstorming.md`. Wegwerfcode, kein Fundament.

## Starten

```bash
npm install
npm run import         # baut data/*.json aus dnd-books (DnDScrapper) und elarion
npm run import:rules   # Regeln für die Charaktererstellung aus dem Spielerhandbuch 2024 (data/rules.json)
npm run import:mausritter  # Mausritter: Kompendium und Regeldaten aus data/mausritter/*.md (data/mausritter.json)
npm run dev      # API :5174 + Web :5173  → http://localhost:5173
```

Pfade überschreibbar mit `DND_BOOKS=… ELARION=… npm run import`. `workspace/state.json` löschen setzt die Beispieldaten zurück.

## Zwei Oberflächen

Die Leiste ganz oben ist nur für den Prototyp: Wechsel zwischen den Oberflächen und Anmelden als anderer Benutzer (Ersatz für Keycloak).

| | **Web-App · Gruppe** (`/`) | **Agenten-App · Studio** (`/studio`) |
|---|---|---|
| Für | alle in einer Kampagne | Spielleitung und Welt-Contributors |
| Inhalt | Meine Kampagnen, Sessions mit Terminumfrage und Logs, mein Charakter, Welt-Wiki, Kompendium | Dashboard · Planung (Sessions, Plot, NSCs, Dokumente, Encounter) · Worldwriting · Session leiten |
| Bearbeiten | eigene Logs, eigener Charakter, Abstimmungen | alles, volles CRUD von Hand, Löschen mit Rückgängig |
| Assistent | eingeschränkt, nur lesen (Mock für z. B. Gemini) | lokaler Agent mit vollem Zugriff über MCP: Claude Code, OpenAI Codex oder Gemini CLI, wie in Magpie |

Beispiel-Benutzer: **Michael** leitet «Die Wiederkehr» und «Zweite Runde», spielt im «Faerûn-Oneshot» mit (Leitung Ivo) und ist Owner von Elarion. **Dana** spielt in «Die Wiederkehr» und schreibt als Contributor an Elarion. **Anna**, **Ivo**, **Jana** zum Vergleich.

## Bedienung

- **⌘P** Befehlsleiste wie in VS Code und Magpie: unscharfe Suche über Befehle, Kampagnen, Sessions, Inhalte und Kompendium. **⌘⇧P** öffnet sie mit `>` (nur Befehle). Präfixe: `>` Befehle, `#` Kompendium, `@` Inhalte, `!` Sessions. Befehle wie «Neuer NSC…» fragen den Namen direkt in der Leiste ab.
- **⌘,** Einstellungen: Profil, Darstellung, Benachrichtigungen, im Studio zusätzlich **Agent** (welche lokale CLI, Modell, Verbindung testen).
- Profilmenü: in der Web-App unten in der Seitenleiste, im Studio oben rechts. «Konto wechseln» ersetzt im Prototyp den Keycloak-Login.

## Charaktere und Mitglieder

- **Charaktere** (Studio › Charaktere): geführte Erstellung nach dem Spielerhandbuch 2024 (Klasse, Hintergrund, Spezies, Attribute mit Standardreihe/Punktekauf/Würfeln und Hintergrund-Erhöhung, Fertigkeiten, Ausrüstung, Zauber, Details), speichert laufend als Entwurf. Charakterbogen mit berechneten Werten, TP-Verwaltung und Stufenaufstieg (TP, neue Merkmale, Unterklasse). Ein Spieler kann mehrere Charaktere haben (Status aktiv, tot, Ruhestand); die Spielleitung erstellt auch Charaktere für Spieler oder als Bogen für NSCs.
- **Mitglieder**: Kampagne › Mitglieder (Spielleitung und Spieler einladen, Rolle ändern, entfernen, Charaktere pro Spieler) und Worldbuilding › Mitglieder (Owner, Contributors).
- Noch nicht abgebildet: Auswahlen innerhalb von Merkmalen (z. B. Elfen-Abstammung, Scharfe Sinne, Zauber des Talents «Eingeweihter der Magie»), Attributserhöhung/Talent beim Aufstieg, Multiclassing, Rüstungsklasse aus Rüstung.

## Regelsysteme: D&D 2024 und Mausritter

Das System hängt an der Kampagne (Regelsystem beim Anlegen wählen) und am Charakter. In einer Mausritter-Kampagne zeigen alle systemabhängigen Seiten die Mausritter-Variante; Beispiel: Kampagne «Die Grafschaft von Ek» (Spielleitung Michael, Mäuse von Dana und Anna).

- **Kompendium**: Regeln & Tabellen, Zauber (2W8), Kreaturen, Ausrüstung; gebaut aus `data/mausritter/*.md`. Suche, Befehlsleiste und Auswahlen zeigen nur das System der aktiven Kampagne.
- **Charaktere**: Maus auswürfeln (3W6, zwei höchste; tauschen), Hintergrund aus TP × Kerne, Startausrüstung, Details. Bogen mit Maximal/Aktuell, Proben (Vorteil/Nachteil, Nachteil automatisch bei Verletzt, Entkräftet, Belastung), Schaden TP → STÄ mit kritischem Schaden, Rasten, Stufenaufstieg, Zauber wirken. Inventar wie S. 8: Pfoten, Körper, Rucksack 1–6, große Karten über zwei Plätze, Zustände belegen Plätze, Mumm.
- **Werteblöcke**: TP, STÄ, GES, WIL, Rüstung, Angriffe, kritischer Schaden, Will, Varianten; Kreaturen aus dem Kompendium kopierbar.
- **Begegnungen**: Faustregel statt XP-Budget (Runden der Gruppe gegen Runden der Gegner, Kriegsbundgröße), Reaktionswurf. Tracker ohne Initiativewerte: ahnungslose Gegner → Gruppe zuerst, sonst GES-Probe pro Maus; Treffer mit Rüstung, STÄ-Probe und Moral; Abnutzung nach dem Kampf.
- Code: `server/mausritter.ts`, `web/systems/mausritter/`, `scripts/import-mausritter.mjs`.

## Review-Kommentare

In der Prototyp-Leiste oben rechts: **Kommentieren** schaltet den Review-Modus ein (Elemente werden beim Überfahren markiert, ein Klick öffnet ein Kommentarfeld, Esc beendet). **Reviews** zeigt alle Kommentare mit Pins auf der Seite, filterbar nach Seite und Status.

Jeder Kommentar speichert Seite, Oberfläche, Autor, CSS-Selektor, sichtbaren Text, React-Komponenten und Quelldatei mit Zeile. Ablage: `reviews/reviews.json` und lesbar `reviews/REVIEWS.md`. Zum Umsetzen dem Agenten sagen: «setz die Reviews um».

## Aufbau

| Teil | Was |
|---|---|
| `scripts/import.mjs` | Kompendium EN/DE, Weltartikel, Kampagne inkl. NSCs und Encountern, mit Markdown-Quelltext zum Bearbeiten |
| `server/store.ts` | Datenmodell: Benutzer, Welten (Owner, Contributors), Kampagnen (Spielleitung, Gruppe), Sessions (Aufgaben, Logs mit Autoren), eigene Einträge und Überschreibungen für importierte; Rollen pro Kampagne und Welt; CRUD |
| `server/index.ts` | REST-API mit Rechteprüfung, Agenten-Adapter (`/api/agents`, `/api/agent`), eingeschränkter Web-Assistent (`/api/assistant`) |
| `server/mcp.ts` | MCP-Server `dmtool`: dieselben Operationen wie die Oberfläche (lesen, `create_item`/`update_item`/`delete_item`, Encounter, Sessions, Logs, Welten, Kampagnen) |
| `web/` | React + Vite; `pages/Studio.tsx` ist die Agenten-App, der Rest die Web-App |

## Agenten

Wie in Magpie (`Dg.AgentWorkspace`, `core/sessions/agents.ts`) ein Adapter pro lokaler CLI: Binary, Aufruf, Übergabe des MCP-Servers. Claude Code läuft strukturiert (Werkzeugaufrufe sichtbar, fortsetzbar). Codex und Gemini laufen im Textmodus und sind ungetestet, weil die CLIs hier nicht installiert sind. Magpie selbst lässt Sessions als echte Terminal-Sessions in tmux laufen; das wäre der Weg für das richtige Produkt.

Agent im Terminal statt im Browser: `cd workspace && claude` (nutzt `.mcp.json` und `CLAUDE.md`).

## Nicht drin

Charaktererschaffung und Charakterbogen (nur Name, Klasse, Stufe), Arcs und Phasen anlegen, Bilder und Karten, echte Logins und Einladungen, Druck nur rudimentär.
