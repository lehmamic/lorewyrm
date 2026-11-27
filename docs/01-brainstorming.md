# Brainstorming

## Input 2026-11-20

- Mir fehlt ein Tool, das mich bei der Vorbereitung und Durchführung meiner D&D-Kampagnen und Sessions unterstützt.
- Ich habe eine Weltenbeschreibung für die Welt „Elarion“. Sie soll in Elarion-Kampagnen eingebunden werden. Die Weltenartikel könnten später auch direkt im DM Tool leben.
  Die Weltenbeschreibung liegt heute im Repo `elarion` (Weltenwiki als Astro-Site, plus Kampagnenmaterial für D&D 5e / Daggerheart).
- Falls Artikel im Tool geschrieben werden: Editor mit Blöcken (Block Notes) oder einfaches Markdown. Markdown wirkt eher zu simpel.
- Automatische Verlinkung von Artikeln: Gibt es einen Artikel z. B. über „Trafalgar“ und wird Trafalgar in einem anderen Artikel erwähnt, erzeugt der Lesemodus automatisch einen Link darauf.
- Handlungsstränge grafisch dargestellt sehen.
- Verschiedene Regelsysteme unterstützen, in erster Linie D&D 5.5e.
- Vollständig zweisprachig: Englisch und Deutsch.
- Die D&D-Bücher liegen bereits übersetzt (EN/DE) im Repo `dnd-books` (DnD Scrapper, `~/Data/Repositories/DnDScrapper`).

## Input 2026-11-23

- Plot, NSCs usw. in einer grafischen Übersicht verwalten. Einzelne Schritte evtl. als Markdown oder Block Notes (Markdown wäre fast cooler).
- Alle Referenzen browsen, durchsuchen und verlinken können, z. B. Monster-Stats, Items, Zauber, Talente, Hintergründe.
- Ein Tool wie Magpie (für Code-Entwicklung) finde ich cool. So etwas als Support für die Session-Vorbereitung wäre spannend. Oder doch lieber eine Web-App, auf die alle Teilnehmer Zugriff haben (Referenzen, Session-Management, Worldbuilding, Session-Logs)?
- Bilder und Karten unterstützen.
- Session-Management: Sessions planen, Gruppen verwalten, Spieler einladen (Invite).
- Evtl. Anbindung an WhatsApp-Gruppen, z. B. für Notifications aus dem Tool.
- Hilfe bei der Terminfindung: z. B. 3 Sessions mit jeweils mehreren Datumsvorschlägen. Spieler können abstimmen oder Gegenvorschläge machen.
- Serientermine einrichten, z. B. „erster Sonntag im Monat“ oder „jeden Mittwoch“.
- Kompletter Character-Creation-Workflow und Character Sheet, inklusive Level-up.
- Druckausgabe: Character Sheet, Zauberkarten und Monsterkarten, jeweils übersetzt (EN/DE).
- KI-Agent (z. B. über Claude Code Sessions): Fragen stellen und direkt beantwortet bekommen. Auch im Character-Creation-Workflow, der auch komplett vom Agent geführt sein kann.
- NSC-Templates mit Name, Motivation, Hintergrund, Loot, Beziehungen und Locations.
  - NSCs haben Stat Blocks: alle Standard-Stat-Blocks zuweisbar, eigene Stat Blocks erstellbar.
  - Beziehungen und Locations grafisch dargestellt, evtl. mit Drill-down.
  - Während einer Session muss alles einfach, intuitiv und schnell auffindbar, navigierbar und zugreifbar sein.
- Encounter-Manager mit Schwierigkeitsberechnung.
  - Generische Monster planbar (z. B. Goblin-Krieger), aber auch Unique-Gegner wie „Einauge“, der den Stat Block des Goblin-Bosses referenziert.
  - Integriert mit einem Initiative-Tracker.
  - NSCs und freundliche Charaktere inbegriffen.
  - Loot pro Encounter festlegbar.
  - Encounters in die grafische Drill-down-Übersicht (Kampagne → Session → Plot) eingebunden.
- Überall verlinken (Texte, Character-Workflow, Character Sheet usw.): Wird z. B. ein Zauber oder Item erwähnt, wird es verlinkt. Ein Popup zeigt eine Kurzversion, falls der ganze Eintrag nicht hineinpasst.
- Login über Keycloak.
- Agent-Unterstützung beim Schreiben. Bisherige Erfahrungen: Texte klangen stark nach LLM. Ziel: Sie sollen wie von einem professionellen Autor klingen.

## Input 2026-11-23 (nach dem ersten Prototyp)

- Look: modern statt RPG-mässig. Moderne Apps arbeiten auch mit Farbverläufen.
- Eine Welt kann mehrere Kampagnen haben. Jede Kampagne hat ihre eigene Gruppe.
- Eine Kampagne oder Session kann auch in einer Welt spielen, für die es keine eigene Weltbeschreibung gibt, z. B. Faerûn.
- Wie erstelle ich eine Welt und eine Kampagne? Mit Übersicht usw.
- Der Prototyp vermischt zwei Achsen: WebApp vs. Agenten-App und Vorbereitungsmodus vs. Spielmodus.
- In der Agenten-App ist alles möglich: alles lesen, bearbeiten usw., mit voller Agenten-Unterstützung, z. B. Claude Code (wie Magpie).
- Die WebApp kann auch einen Assistenten haben, der aber vermutlich eingeschränkt ist, z. B. über Gemini.
- Die WebApp ist dann evtl. weniger dafür da, das Spiel zu begleiten.
- Die Agenten-App hat Tabs wie Magpie (Dashboard, Desk, Fokus), aber eben mit Planung, Worldwriting o. ä. und «eine Session durchführen».
- Im Prototyp geht Erstellen und Bearbeiten nur per Assistent. Es sollte auch alles manuell möglich sein, ganzes CRUD.
- Ein Spielleiter kann in einer anderen Kampagne auch Spieler sein.
- Spieler können Session-Logs schreiben.
- Eine Welt kann mehrere Contributors haben.
- In der lokalen App soll man wie in Magpie mit dem lokalen Claude Code, OpenAI Codex oder Gemini arbeiten können (Referenz: Repo `Dg.AgentWorkspace`).
- Eine einzelne Session kann durchaus in einer anderen Welt spielen. Die Frage ist, wie sehr wir das einmodellieren. Beispiel: In der Elarion-Kampagne kommen die Helden evtl. nach Faerûn, z. B. mit dem Zirkus.
- Evtl. die Session-App (Agenten-App) auch für Spieler machen, z. B. Charakter erstellen usw. Dann haben wir das Session-Problem nicht in der WebApp.
- Das «Angemeldet als» kann schöner nach Standard gemacht werden, mit Profil und einem Settings-Screen.
- Der Agent kann in diesen Settings definiert werden.
- Die App hat ein Command+P-Interface, ähnlich zu VS Code oder Magpie.

## Input 2026-11-23 (Review-Kommentare im Prototyp)

- Das Konto wird durch Ausloggen/Einloggen definiert, ein «Konto wechseln» braucht es nicht.
- Die Settings (Kampagnenwelten) sind systemabhängig. Das System nicht auf D&D 5.5e einschränken, geplant sind z. B. auch Shadowrun oder Daggerheart. Zum Start konzentrieren wir uns auf D&D 5.5e. Die neuen Settings nicht vergessen.
- Die Farbe einer Welt (bzw. Kampagne) soll später auch wechselbar/editierbar sein.
- Ein Titelbild soll auch möglich sein.
- Planung, Worldwriting und Session leiten wirken oben noch unübersichtlich, planlos und unzusammenhängend. Grundsätzlich sind wir in einer Kampagne (auch für One-Shots) und planen diese oder leiten eine Session darin, oder wir sind im Worldbuilding.
- Die Kampagnenauswahl sollte etwas abgesetzt sein, sie ist nicht auf dem gleichen Level wie die anderen Reiter, sondern eher eine Unterauswahl.
- Eine Welt kann theoretisch für mehrere Regelsysteme gelten. Das System gehört eher auf die Ebene der Kampagnenerstellung.
- Bei offiziellen Settings ist die Systemwahl nützlich, weil Settings oft an ein Regelwerk gebunden sind. Sie fungiert dort eher als Filter.
- Den Workflow-Ansatz beim Anlegen (Schritte) finde ich gut.
- Beim Anlegen einer Kampagne mit neuer Welt oder offiziellem Setting die Weltenerstellung 1:1 übernehmen, es ist ja dasselbe.
- Spielrhythmus: kann auch mehrmals wöchentlich oder mehrmals monatlich sein.
- Im Monatsrhythmus kann es auch mehrere Tage in derselben Woche geben.
- Die Termine können zu verschiedenen Zeiten stattfinden.
- Idee: Die App hat ein MCP, so dass der Agent die App direkt steuern kann.
- Requirement: Die Bücher sind ein Lizenzprodukt. Sichtbar dürfen sie nur für Teilnehmer von Kampagnen sein, für die ich das freigeschaltet habe. Alle anderen haben nur Zugriff auf die Inhalte, die durch das SRD definiert sind.
- Das Kompendium ist in der Agenten-App genauso wichtig, wenn nicht noch wichtiger.
- NSCs: Orte sollen aus den Kampagnendokumenten und aus der Welt auswählbar sein, Beute aus den Gegenständen des Kompendiums.
- Was bedeuten der Session-Status «Idee» und die farbigen Status-Punkte? Das muss man verstehen oder lernen können.
- Die Anzahl der Terminvorschläge einer Umfrage selbst festlegen (Default 3).
- (Gilt für die App:) Bei Welten und Kampagnen fehlt die Mitgliederverwaltung.
- Es fehlt die Charaktererstellung. Ich möchte wie die Spieler einen vollständigen, funktionierenden D&D-Charaktererstellungs-Workflow und Editor haben.
- Ich möchte auch für Spieler Charaktere erstellen und ihnen zuweisen können.
- Ein Spieler kann mehrere Charaktere haben (die können ja auch sterben).
- Für gewisse NSCs macht es evtl. Sinn, auch Charaktere erstellen zu können.

## Input 2026-11-24 (Review-Kommentare im Prototyp)

- Wenn, dann sollten alle Texte, die mehr als nur eine Zeile sind, Markdown sein. Das gilt grundsätzlich im ganzen System.
- NSCs sollten wie alle anderen «Artikel» einen Haupt-Content haben, plus ihre spezifischen Felder.
- NSC-Beute: Es kann mehrere Sachen geben, und auch hier sollen beim Überfahren mit der Maus die Daten angezeigt werden.
- NSCs mit Charakterbogen gehören nicht in die Mitgliederverwaltung, NSCs haben nichts mit Spielern zu tun.
- Charaktere sind im Prototyp global, global gibt es aber kein definiertes System. Deshalb eher in der Kampagne. Tricky: Wie macht man es, dass z. B. in einer neuen Kampagne Charaktere weitergespielt werden?
- Referenz für den Charakterbogen: Screenshot eines Charakters in D&D Beyond (Zwerg Paladin 1 in der Kampagne Elarion). Kopfzeile mit Stufe und XP, Kurze und Lange Rast, Heroische Inspiration, TP mit Heilen/Schaden, passive Werte und Sinne, Übung und Training, Verteidigung und Zustände, Reiter Aktionen, Zauber, Inventar, Merkmale, Hintergrund, Notizen.
- Wo gebe ich die Termine für eine Terminumfrage ein?
- Wir haben einen Rhythmus für die Sessions eingegeben. Wie widerspiegelt sich der in der Sessionplanung?
- Braucht es den Dokumenttyp «Teil» wirklich? Können wir das nicht als «Plot» abkürzen? Ein Plot kann aus mehreren Szenen bestehen. Quests sind doch auch einfach Plots.
- Pro Encounter müsste ich definieren, welche Spieler daran teilnehmen. Erst daraus lässt sich die Schwierigkeit berechnen.
- Für die Schwierigkeit die Standard-Encounter-Logik aus dem DMG 2024 verwenden.
- Stand jetzt kann man nur Standard-Monster bzw. Wertekästen hinzufügen. Eigene Wertekästen müssen erfassbar sein, so dass man sie im Encounter, aber auch bei den NSCs verwenden kann.
- Die Kampagnenauswahl in der Kontextleiste ist noch nicht gleich ausgerichtet und gleich gross wie die Navigation.
- Vorschlag: Alles, was ein «Dokument» ist (z. B. NSCs, Plots, Orte), bekommt im Editor ein zweispaltiges Layout. Links ein grosses Content-Feld, rechts die Zusatz-Metadaten wie Ort, Wertekasten usw.

## Input 2026-11-24 (weitere Review-Kommentare)

- Ich kann keinen Plot anlegen, der Anlegen-Knopf ist immer gesperrt.
- Die Kampagnen-Zuweisung würde ich nicht in der Charaktererstellung machen. Wenn wir globale Charaktere haben, gehört die Zuweisung in die Kampagnen.
- Globale Charaktere gehören immer dem eingeloggten Benutzer. Wenn die Spielleitung Charaktere für einen anderen Benutzer erstellt oder zuweist, liegen diese unter der Kampagne. Dafür braucht es evtl. einen eigenen Navigationspunkt «Charaktere» in der Kampagne.
- Wenn wir globale Charaktere haben, muss man bei der Charaktererstellung das System festlegen.
- Auch das Kompendium ist regelsystemspezifisch. Auf der globalen Ebene gibt es kein System, deshalb gehört das Kompendium auf die Kampagnenebene.
- Im Dokument-Editor: Der Metadaten-Block sollte auf gleicher Höhe wie das Hauptfeld beginnen, das Layout wirkt verzerrt. Keine eigene Scrollbar für den Block, wenn, dann scrollt der ganze Editor.
- Werteblock: Fertigkeiten als Zeilen erfassen, jede Zeile mit zwei Feldern (Fertigkeit und Wert)?
- Werteblock: im Lesemodus nur den Wertekasten zeigen (wie bei den NSCs), Bearbeiten öffnet die Eingabefelder?
- Beute im Encounter: kein Browser-Popup, sondern ein schönes Design. Mit Suche in den Gegenständen, aber auch Freitext. Würfelwerte sollen erkannt werden, z. B. 1W6 oder englisch 1D6.
- Was bedeuten die farbigen Status-Punkte? Per Mouseover erklären statt mit einer Legende.
- Für UX- und Design-Arbeit immer den Skill ui-ux-pro-max verwenden (im AGENTS.md des Projekts festgehalten).

## Input 2026-11-24 (Review-Kommentare, dritte Runde)

- Im Charakter-Builder muss nicht erwähnt werden, dass die Zuweisung in der Kampagne geschieht.
- Zur Fraktion eines NSC müsste es eigentlich einen Artikel-Typ geben. Im Elarion-Wiki gibt es das schon. Artikel sollten im Worldbuilding, aber auch in Kampagnen möglich sein. Die Artikel-Kategorien von Elarion können wir übernehmen.
- Auch der Ort eines NSC sollte ein Artikel-Lookup sein. Wir wollen das alles schlussendlich grafisch mit Drilldown anzeigen.
- Initiative stimmt nicht ganz mit den D&D-Regeln überein: Monster vom gleichen Typ haben die gleiche Initiative.
- Werteblock: Warum braucht es zwei Kacheln ineinander?
- Magpie hat einen schönen Verlauf im Hintergrund (grosses, weiches violettes Licht auf dunklem Grund). So etwas Ähnliches wäre auch für das DM Tool schön.

## Input 2026-11-24 (Spieler in der Agenten-App)

- Spieler können auch eine Kampagne, in der sie nur mitspielen, in der Agenten-App öffnen. Dort dürfen sie nur das machen, was Spieler dürfen, und sehen nur, was sie sehen dürfen.

## Input 2026-11-24 (Artikel als Grundstruktur, Session leiten)

- Artikel haben eine Kategorie (siehe Elarion-Repo) und sind hierarchisch: Ein Artikel kann einen Parent haben. Plot, Ort, Notiz usw. sind alles Artikel, auch in der Kampagne. Diese Grundstruktur wollen wir so beibehalten. Ein Plot kann in der Kampagne aber eine besondere Behandlung haben.
- Wenn ich eine Session leite, möchte ich per Knopfdruck von Teil zu Teil navigieren. Vermutlich ist ein Teil eine Szene?

## Input 2026-11-24 (Szenen als Baum)

- Beim Spielen kann ich nicht immer nur mit «Weiter» weitergehen. Vielleicht habe ich einen Teil frei gemacht und muss dann eine Szene überspringen oder zurückgehen.
- Es ist eher ein Baum als eine Liste: Je nach Wahl der Spieler gibt es mehrere Möglichkeiten, welche Szene als nächste kommt.
- Wäre mega cool, das auch grafisch zu sehen.

## Input 2026-11-24 (Umsetzung Szenen-Graph)

- «Ja mach mal, wir können immer noch korrigieren»: Artikel-Struktur, Szenen-Graph und Leiten mit Übergängen umsetzen.

## Input 2026-11-24 (Teil 1 als Szenen)

- «Bau mir kurz den Weg nach Greyford mit Plot und Szenen nach»: Phase 1, Teil 1 als Szenen-Graph mit Verzweigungen (Bache, Gefangener, Wald, Fenn im Stich lassen, mitfahren oder stellen).
- Dabei aufgefallen: Ein längerer Plot (18 Szenen) wird mit «alles einpassen» unlesbar klein. Der Graph bleibt jetzt lesbar gross und wird verschoben.

## Input 2026-11-24 (Leiten ohne Graph)

- Der Graph links ist beim Spielen zu unübersichtlich. Der Block «Wie geht es weiter?» ist interessant, und zwar so: links alle möglichen Eingangsszenen (der genommene Weg markiert, die anderen wie deaktiviert), in der Mitte der jetzige Schritt, rechts alle möglichen nächsten Schritte. «Schritt zurück» und die Auswahl darunter bleiben.

## Input 2026-11-24 (Reihenfolge)

- Plots, ihre Kinder usw. sortieren können, also die Reihenfolge ändern.

## Input 2026-11-24 (Strasse nach Greyford, gröber)

- Die Strasse nach Greyford war zu fein zerstückelt. Ungefähr diese Szenen: Intro, Der Wagen steckt fest, Der erste Überfall, Die Stunde danach, Der zweite Überfall, Flucht hinter die Mauern, Angekommen.
- Realistischere Struktur: Arc 1 → Phase 1 → Die Strasse nach Greyford.
- Plots enthalten nur eine Zusammenfassung, worum es geht. Die Details stehen in den Szenen, die man beim Spielen sieht.
- Der Spielleiter spielt nicht mit dem Prototyp, nutzt ihn aber, um die Struktur «real life» durchzudenken.

## Input 2026-11-24 (Quests als Plots)

- Für jede Quest einen eigenen Plot machen: Zusammenfassung im Plot, Details in Szenen.

## Input 2026-11-24 (Leseansicht wie Editor)

- Die Leseansicht der Szenen wie die Bearbeitungsansicht gestalten: Metadaten wie «Wie geht es weiter?» und Encounter in die rechte Seitenleiste.

## Input 2026-11-25 (Mausritter als zweites System)

- «Wir haben das Regelbuch für Mausritter als Markdown. Ich möchte jetzt Mausritter als zusätzliches System in den Prototyp reinbringen. Zu beachten: Ich kann Mausritter als System für eine neue Kampagne auswählen. Alle Seiten in einer Mausritter-Kampagne, die systemabhängig sind, zeigen die Mausritter-Version der Seite. Auch die Logik sollte angepasst werden. Betroffen sind: gesamtes Kompendium, Charakterbögen und Charaktererstellung, Monster, Werteblöcke, Begegnungs-Schwierigkeitsberechnung und Initiative. In der richtigen Applikation sollte dies (Datenstruktur etc.) vermutlich generisch sein, im Prototyp lasse ich dir freie Hand.»
- «Du hast auch die Fotos, um zu sehen, wie z. B. ein Charakterbogen aussieht.»

## Anforderungen

- **Lizenz der Bücher:** Die Inhalte aus den Büchern (Spielerhandbuch, Monsterhandbuch, Spielleiterhandbuch 2024, inkl. Übersetzungen) sind ein Lizenzprodukt. Volltext, Wertekästen und Kurzversionen dieser Inhalte sieht nur, wer Teilnehmer (Spielleitung oder Spieler) einer Kampagne ist, für die der Lizenzinhaber die Bücher freigeschaltet hat. Alle anderen sehen nur die Inhalte des SRD 5.2.1 (CC-BY-4.0).
  - Die Freischaltung gilt pro Kampagne und wirkt im Kontext dieser Kampagne. Wer in Kampagne A freigeschaltet ist und in Kampagne B nicht, sieht in B nur das SRD.
  - Gilt überall, wo Inhalte erscheinen: Kompendium, Suche und Befehlsleiste, Auto-Verlinkung und Kurzversion beim Überfahren, Wertekästen von NSCs, Encounter, Druck, WebApp-Assistent und beide MCP-Server bzw. Agenten.
  - Nicht freigeschaltete Einträge sind nicht nur ausgeblendet, sondern werden vom Server gar nicht ausgeliefert. Ein Verweis auf einen Buch-Eintrag zeigt dann höchstens den Namen mit dem Hinweis «nur im Buch».
  - Machbarkeit: Das SRD 5.2.1 liegt in `dnd-books` als PDF und Text vor (EN und DE). Damit lässt sich jeder Kompendium-Eintrag als «SRD» oder «Buch» markieren.

- **Markdown überall:** Jedes Textfeld, das mehr als eine Zeile hat, ist Markdown, mit Vorschau und automatischer Verlinkung (NSC-Felder, Logs, Live-Notizen, Pitch, Beschreibungen, Charakterdetails, Werteblock-Abschnitte). Einzeilige Felder bleiben Text.

- **Artikel als Grundstruktur:** Alle Texte in Welt und Kampagne sind Artikel mit Kategorie (Liste aus Elarion) und optionalem Parent. Plot, Szene, Ort und Notiz sind Kategorien, keine eigenen Typen. Die Kampagne kennt zusätzlich die Kategorie Szene. Der Plot bekommt in der Kampagne eine eigene Ansicht (geordnete Szenen, Status).
- **Session leiten Szene für Szene:** Szenen bilden einen Graphen, keine Liste: Eine Szene hat Übergänge zu möglichen Folgeszenen, jeweils mit kurzer Bedingung («wenn sie dem Boten folgen»). Im Modus Leiten zeigt die aktuelle Szene ihre Übergänge als Knöpfe. Springen zu jeder Szene, Zurück und Überspringen gehen jederzeit. Was improvisiert wurde, lässt sich als freier Abschnitt festhalten.
- **Szenen-Graph:** Die Szenen eines Plots bzw. einer Session sind grafisch sichtbar (Knoten und Pfeile). Beim Leiten markiert der Graph die aktuelle Szene, den bisher gespielten Weg und offene Pfade.

## Ziel

## Ideen

- Hybrid statt Entweder-oder: Web-App als gemeinsame Basis (Referenzen, Welt, Session-Logs). Darin ein DM-Bereich für die Vorbereitung mit KI-Unterstützung im Stil von Magpie. Spieler sehen nur, was der DM freigibt.
- Datenmodell: Welt → Kampagnen → Gruppe, Sessions, Encounter, NSCs. Die Kampagne ist der Arbeitskontext: Sessions, Encounter, Plot und Gruppe gehören zu ihr, die Welt wird geteilt.
- Zwei Arten von Welten: eigene Welt (mit Wiki, z. B. Elarion) und offizielles Setting (z. B. Faerûn, Eberron) als blosser Rahmen ohne eigene Beschreibung, höchstens mit Notizen und Quellenangabe.
- Kampagnentypen: Kampagne (mehrere Arcs) und One-Shot.
- Anlegen als geführter Ablauf in Schritten (bestätigt): Welt wählen oder neu anlegen → Grunddaten (Name, Pitch, Regelsystem, Startstufe) → Gruppe einladen → Rhythmus (Serientermin). Danach Kampagnen-Übersicht mit «Nächste Schritte» als Onboarding. Alternativ mit dem KI-Assistenten im Gespräch anlegen.
  - Eine neue Welt im Kampagnen-Ablauf wird mit genau demselben Formular angelegt wie über «Neue Welt» (ein Baustein, zwei Einstiege).
  - Keine Vorschaukarte neben dem Formular; das Ergebnis sieht man danach auf der Übersicht.
  - Session-Lebenslauf: **Entwurf** (ohne Termin, Inhalt wird schon geplant) → **Terminumfrage** → **Geplant** (Termin fix) → **Gespielt**. Jeder Status hat Farbe und Erklärung (Legende, Tooltip), damit die farbigen Punkte lernbar sind.
  - Terminumfrage: Anzahl der Vorschläge frei (Default 3), vorbefüllt aus dem Serientermin, einzelne Daten änderbar, eigene ergänzen.
  - Rhythmus als Liste von Terminen: jeder Termin hat Wochentag und Uhrzeit, im Monatsrhythmus zusätzlich die Wochen (1.–4., letzte). So geht «jeden Dienstag 19:00 und Samstag 14:00» genauso wie «in der 1. Woche Freitag 19:00 und Samstag 14:00». Daneben «nach Absprache».
- Kampagnen-Umschalter in der Seitenleiste, gruppiert nach Welt.
- Zwei Oberflächen mit klaren Rollen (löst den Hybrid-Gedanken oben ab):
  - **Agenten-App** = das Werkzeug des DM. Voller Zugriff (lesen, bearbeiten, anlegen), Agent auf dem Niveau von Claude Code, lokal wie Magpie. Modi als Tabs: Dashboard (alle Kampagnen, nächste Sessions, offene Vorbereitung), Planung (Board pro Session/Arc mit Aufgaben, Agenten arbeiten parallel), Worldwriting (ein Artikel/NSC/Dokument im Fokus, Agent daneben), Session durchführen (Szenen, Initiative, Nachschlagen, Live-Notizen, die zum Session-Log werden).
  - **WebApp** = das Fenster für die Gruppe. Termine und Umfragen, Kompendium, freigegebene Welt-Artikel, Session-Logs, Charakterbögen. Eingeschränkter Assistent (z. B. Gemini): beantwortet Regel- und Weltfragen aus freigegebenen Inhalten, bearbeitet nichts und sieht keine DM-Geheimnisse.
- Manuell zuerst, Agent als Beschleuniger: Jede Entität (Welt, Kampagne, Arc/Phase, Session, NSC, Ort, Quest, Encounter, Welt-Artikel, Charakter) lässt sich ohne Agent anlegen, lesen, bearbeiten und löschen. Der Agent nutzt dieselben Operationen (über den MCP-Server) und kann nichts, was die Oberfläche nicht auch kann. So bleibt das Tool ohne Agent voll nutzbar, und was der Agent anlegt, lässt sich von Hand nachbearbeiten.
  - Bearbeiten direkt in der Ansicht (inline), Löschen mit Rückgängig statt Bestätigungsdialog.
  - Gilt für beide Oberflächen im Rahmen ihrer Rechte: in der Agenten-App alles; in der WebApp das, was Spieler dürfen (eigener Charakter, Abstimmungen, eigene Notizen).
- Agenten wie in Magpie: ein Adapter pro Agenten-CLI (Claude Code, OpenAI Codex, Gemini CLI), lokal installiert und mit dem eigenen Login bzw. Abo des Nutzers. Jeder Adapter weiss, wie man startet, fortsetzt und den MCP-Server des DM Tools mitgibt. Magpie lässt die Sessions als echte Terminal-Sessions in tmux laufen (überleben einen Neustart, auch von aussen fortsetzbar) und nutzt headless `claude -p` nur für kleine Hintergrund-Jobs. Das passt auch hier: Arbeitssessions im Terminal, kleine Jobs (Log-Entwurf, Zusammenfassung, Stilprüfung) headless.
- Rollen hängen an der Kampagne bzw. Welt, nicht am Konto. Ein Konto, mehrere Rollen:
  - Kampagne: Spielleiter (evtl. mehrere, Co-DM) oder Spieler. Wer in Kampagne A leitet, kann in Kampagne B mitspielen und sieht dort nur, was Spieler sehen.
  - Welt: Owner und Contributors. Contributors schreiben am Wiki mit; die Geheimnisse einer Kampagne bleiben bei deren Spielleitung.
  - Die Oberfläche richtet sich nach der Rolle im aktuellen Kontext: als Spieler die WebApp, als Spielleiter oder Contributor zusätzlich die Agenten-App.
- Session-Logs mit mehreren Autoren: Der Spielleiter schreibt seinen Log (was tatsächlich passiert ist, inkl. Geheimnissen), Spieler schreiben eigene Einträge (Tagebuch aus Sicht des Charakters, Zusammenfassung, Notizen). Jeder bearbeitet und löscht nur seine eigenen Einträge.
- Den Spielmodus des DM gibt es damit nur in der Agenten-App. Im Spiel nutzen die Spieler die WebApp höchstens für ihren eigenen Charakter (Bogen, Zauberkarten, eigene TP). Siehe weiter unten: evtl. wandert auch das in die Agenten-App.
- Agenten-App-Bereiche: Dashboard · Kampagnen · Worldbuilding · **Kompendium**. Das Kompendium gehört gleichrangig dazu, beim Vorbereiten und am Tisch braucht man es ständig.
- Verknüpfen statt Freitext, wo es eine Quelle gibt: Felder wie Ort, Beute oder Wertekasten eines NSC bieten Vorschläge aus Kampagnendokumenten, Welt und Kompendium an; freier Text bleibt möglich. Gewählte Einträge werden verlinkt.
- Mitgliederverwaltung in der App, pro Kontext:
  - Kampagne: Spielleitung (auch mehrere, Co-SL) und Spieler; einladen (Name oder E-Mail), Rolle ändern, entfernen, Einladung offen/angenommen. Pro Spieler sieht man seine Charaktere in dieser Kampagne.
  - Welt: Owner, Contributors (schreiben mit), evtl. Leser; einladen, entfernen, Owner übertragen.
  - Erreichbar als eigener Modus in der Kontextleiste (Kampagne: Planen · Leiten · Mitglieder; Welt: Wiki · Mitglieder).
- Charaktere als eigenes Konzept, unabhängig von der Kampagne angelegt und ihr zugewiesen:
  - Ein Charakter gehört einem Spieler (oder der Spielleitung, z. B. vorgefertigte Charaktere für One-Shots) und ist einer Kampagne zugewiesen. Ein Spieler kann mehrere Charaktere haben, pro Kampagne meist einen aktiven; Status aktiv, tot, im Ruhestand, Entwurf. Tote Charaktere bleiben mit Geschichte erhalten.
  - Die Spielleitung kann Charaktere für Spieler erstellen und zuweisen; der Spieler sieht und bearbeitet sie dann selbst.
  - Wichtige NSCs können einen vollen Charakterbogen statt eines Monster-Wertekastens haben (z. B. ein Rivale, der mit der Gruppe levelt).
  - Erstellungs-Workflow nach Spielerhandbuch 2024, geführt in Schritten: Klasse → Herkunft (Hintergrund mit Attributserhöhung und Herkunftstalent, Spezies) → Attributswerte (Standardreihe, Punktekauf oder Würfeln) → Fertigkeiten → Ausrüstung (A/B oder Gold) → Zauber → Details (Name, Gesinnung, Aussehen, Hintergrundgeschichte) → Übersicht. Jeder Schritt erklärt die Optionen mit Texten aus dem Buch (Lizenz beachten) und rechnet live mit (TP, RK, Rettungswürfe, Fertigkeiten, Zauber-SG).
  - Charakterbogen als Editor: alle Werte berechnet, manuell überschreibbar; Stufenaufstieg geführt (TP, neue Klassenmerkmale, Unterklasse ab Stufe 3, Attributserhöhung/Talent, neue Zauber); Spielwerte im Spiel (aktuelle TP, temporäre TP, Trefferwürfel, Zauberplätze, Zustände).
  - Der Agent kann den Workflow auch im Gespräch führen.
- Zwei MCP-Server mit klarer Trennung:
  - **Daten-MCP** (gibt es im Prototyp als `dmtool`): lesen und CRUD auf Welten, Kampagnen, NSCs, Sessions usw. Funktioniert auch ohne laufende App, z. B. aus dem Terminal.
  - **App-MCP** (neu): steuert die laufende App. Der Agent sieht, was offen ist (wie Magpies `current_view`), und kann zeigen statt nur beschreiben: zu einer Seite navigieren, einen Eintrag im Seitenpanel öffnen, ein Element hervorheben, Kampagne oder Welt wechseln, einen Editor mit Entwurf öffnen (Speichern bleibt beim Menschen), eine Meldung zeigen.
  - Am Spieltisch besonders nützlich: «zeig mir den Wertekasten von Einauge», «nächster in der Initiative», «öffne die Szene im Anker», ohne dass der DM klickt.
  - Grenze: Der App-MCP bedient nur die Oberfläche. Ändern von Daten läuft über den Daten-MCP, damit Rechte und Rückgängig an einer Stelle bleiben. Alles, was der Agent in der App tut, ist sichtbar (z. B. kurz hervorgehoben) und bricht ab, sobald der Mensch selbst klickt oder tippt.
  - Technisch: Die App meldet ihren Zustand und empfängt Befehle über eine lokale Verbindung (WebSocket bzw. IPC in der Desktop-App); der App-MCP ist ein dünner Adapter darauf.
- Folge für die Architektur: Wenn die Agenten-App «alles lesen und bearbeiten» soll und Claude Code der Agent ist, liegt nahe, dass Dateien (Markdown + Frontmatter, wie heute in `elarion`) die Quelle der Wahrheit sind. Die WebApp zeigt dann den freigegebenen Stand. Das ist dasselbe Muster wie bei `elarion`: Repo als Werkstatt, Astro-Site als veröffentlichte Ansicht.
- Weltwechsel einer Session, möglichst schlank modelliert: Die Kampagne hat eine Heimatwelt. Eine Session (oder später ein Arc bzw. eine Phase) kann eine abweichende Welt angeben, z. B. «Session 14 spielt in Faerûn». Wirkung: Verlinkung und Suche greifen dann zuerst auf die Inhalte dieser Welt, der Assistent bekommt sie als Kontext, und auf der Welt-Seite von Faerûn taucht die Elarion-Kampagne als Gast auf. Mehr braucht es vorerst nicht, keine Mehrwelten-Kampagne als eigener Typ.
- Agenten-App auch für Spieler (löst die Frage, was Spieler während der Session brauchen): Spieler nutzen dieselbe App mit eingeschränkten Rechten. Darin Charaktererschaffung (auf Wunsch vom Agenten geführt), Charakterbogen, Zauberkarten, eigene Notizen und Logs, während der Session der eigene Charakter. Die WebApp bleibt dann schlank: Termine, Kompendium, freigegebene Welt, Logs lesen. Die Rollen-Logik von oben gilt unverändert, nur die Oberfläche wird geteilt: Spielleitung sieht Planung, Worldwriting und Session leiten, Spieler sehen Charakter und Session mitspielen.
- Profil und Einstellungen nach Standard: Avatar mit Profilmenü (Name, Profil & Einstellungen, Darstellung, Abmelden), in der WebApp unten in der Seitenleiste, in der Agenten-App oben rechts. Ein Settings-Screen mit Abschnitten: Profil, Darstellung (Theme, Sprache), Agent, Benachrichtigungen, Konto.
  - Agent in den Settings statt im Chat: welcher Agent (Claude Code, Codex, Gemini, mit Erkennung, ob die CLI installiert ist), Modell, Verbindung testen. Das ist eine Einstellung pro Rechner, weil die CLI lokal installiert ist. Der Chat zeigt nur noch, welcher Agent aktiv ist, mit Link zu den Settings.
- Befehlsleiste ⌘P wie in VS Code und Magpie (Vorlage: Magpie `docs/03-screens.md`, «Command bar ⌘P»): eine Leiste über die ganze App, ⌘P öffnet sie überall, ⌘⇧P mit `>` direkt für Befehle.
  - Unscharfe Suche (Buchstaben in Reihenfolge), Treffer gruppiert (Sessions, NSCs & Orte, Welt, Kompendium, Kampagnen, Befehle) und nach dem besten Treffer sortiert, höchstens 5 pro Gruppe.
  - Präfixe: `>` Befehle, `#` Kompendium, `@` Welt und Kampagneninhalte, `!` Sessions. Leer: nächste Session und zuletzt Gewähltes.
  - Befehle: Gehe zu (Modi, Settings), Kampagne wechseln, Neu (NSC, Dokument, Artikel, Session, Encounter, Kampagne, Welt), Theme und Sprache, Agent fragen. Befehle mit Text («Neuer NSC…», «Agent fragen…») schalten die Leiste in einen Eingabemodus.
- Navigation der Agenten-App nach Kontext statt nach Tätigkeit: oben drei Bereiche, **Dashboard** (alles über Kampagnen und Welten hinweg), **Kampagnen** und **Worldbuilding**. Wer in einer Kampagne ist, sieht darunter eine abgesetzte Kontextleiste: welche Kampagne (Auswahl als Unterebene), und darin die Modi **Planen** und **Leiten**. Im Worldbuilding entsprechend: welche Welt, darin das Wiki. One-Shots sind Kampagnen.
- Mehrere Regelsysteme: Das System ist eine Eigenschaft der Kampagne (eine Kampagne spielt nach einem System). Eine eigene Welt ist systemneutral und bekommt kein System; dieselbe Welt kann Kampagnen in verschiedenen Systemen tragen. Offizielle Settings gehören zu einem System (Faerûn zu D&D, die Sechste Welt zu Shadowrun); beim Anlegen filtert die Systemwahl die Liste der Settings. Kompendium, Wertekästen, Encounter-Schwierigkeit und Charakterbogen hängen am System. Start: nur D&D 5.5e (2024) aktiv, Daggerheart und Shadowrun als «geplant» sichtbar. Die Liste der Settings pro System ist pflegbar, dazu freie Eingabe für Settings, die (noch) fehlen.
- Welten und Kampagnen haben ein Erscheinungsbild: Farbe und optionales Titelbild, beides jederzeit änderbar. Das Titelbild ersetzt den Farbverlauf im Banner und auf Karten, die Farbe bleibt für kleine Marker (Punkte, Avatare).
- Konto: Anmelden und Abmelden über Keycloak, kein Kontowechsel in der App.

- NSCs sind Artikel wie alle anderen: Name, Rolle, Fraktion und Ort oben, dann ein Haupttext in Markdown, dann die NSC-Felder (Aussehen, Hintergrund, Motivation, Beziehungen, Geheimnis, Gerüchte) als kleine Markdown-Felder. Beute ist eine Liste: Gegenstände aus dem Kompendium (mit Kurzversion beim Überfahren) oder freie Einträge wie «30 GM».
- Dokumenttypen vereinfachen: **Plot** ersetzt «Teil» und «Quest». Ein Plot ist ein Handlungsstrang oder Auftrag und besteht aus Szenen; eine Szene kann einem Plot zugeordnet sein, der Plot listet seine Szenen. Daneben bleiben Szene, Ort und Notiz.
- Charaktere gehören zu einer Kampagne, weil die Kampagne das Regelsystem festlegt. Weiterspielen in einer neuen Kampagne: «In andere Kampagne übernehmen» kopiert den Charakter in eine Kampagne mit demselben System; die Kopie merkt sich ihre Herkunft, das Original kann in den Ruhestand. Die Spielleitung der neuen Kampagne kann in der Mitgliederverwaltung pro Spieler einen Charakter aus einer früheren Kampagne übernehmen.
- NSC-Charakterbögen hängen am NSC (im NSC-Editor «Charakterbogen anlegen»), nicht an der Mitgliederverwaltung.
- Charakterbogen nach dem Vorbild von D&D Beyond, in unserem Design: Kopf mit XP-Balken, Kurze und Lange Rast, Heroische Inspiration; TP mit Heilen/Schaden und temporären TP; passive Wahrnehmung, Nachforschungen, Motiv erkennen und Sinne; Übung und Training; Verteidigung und Zustände; Reiter Aktionen (Angriffe aus dem Inventar mit Treffer und Schaden), Zauber (Plätze abhaken), Inventar (strukturierte Gegenstände, ausgerüstet ja/nein, RK aus Rüstung und Schild), Merkmale, Hintergrund, Notizen.
- Encounter nach DMG 2024: Pro Encounter wählt man die Teilnehmer (Standard: alle aktiven Charaktere der Gruppe, verbündete NSC-Charaktere optional). Das Budget ist die Summe der XP pro Charakter nach Stufe für Niedrig, Mittel und Hoch; die XP der Gegner werden ohne Multiplikator addiert.
- Eigene Werteblöcke als Eintrag der Kampagne (wie NSCs): alle Felder eines Monster-Wertekastens, HG mit XP automatisch, Abschnitte (Merkmale, Aktionen, Bonusaktionen, Reaktionen, Legendäre Aktionen) in Markdown, Start auch als Kopie eines Kompendium-Monsters. Verwendbar im Encounter und als Wertekasten eines NSC.
- Spielrhythmus in der Sessionplanung sichtbar: Der Rhythmus steht über der Session-Liste (änderbar), darunter die nächsten freien Termine daraus; ein Klick legt eine Session an diesem Termin an. «Neue Session» nimmt den nächsten freien Termin. Die Terminumfrage schlägt die freien Termine vor.
- Terminumfrage als eigener Ablauf: Status «Terminumfrage» öffnet die Einrichtung der Vorschläge; während sie läuft, sieht die Spielleitung pro Vorschlag die Stimmen, kann Vorschläge ergänzen oder entfernen und einen Termin festlegen.

- Einheitlicher Dokument-Editor, zweispaltig: links Titel und ein grosses Markdown-Feld für den Inhalt, rechts eine Metadaten-Spalte je nach Typ (NSC: Rolle, Fraktion, Ort, Wertekasten, Charakterbogen, Beute, dann die Detailfelder; Dokument: Typ, zugehöriger Plot; Welt-Artikel: Kurzbeschreibung, Kategorie, Status). Auf schmalen Bildschirmen rutscht die Metadaten-Spalte unter den Inhalt.

- Charaktere global pro Benutzer: Der Bereich «Meine Charaktere» zeigt die eigenen Charaktere über alle Systeme; beim Erstellen wählt man zuerst das System. Zugewiesen wird in der Kampagne (Kontextmodus «Charaktere»): Spieler weisen eigene Charaktere mit passendem System zu, die Spielleitung erstellt Charaktere für Spieler direkt in der Kampagne. Ein Charakter spielt jeweils in einer Kampagne, frühere Kampagnen bleiben als Verlauf.
- Kompendium pro Kampagne, weil es am Regelsystem hängt: als Kontextmodus der Kampagne statt als globaler Bereich.
- Status-Punkte (Sessions, Encounter, Artikel) erklären sich per Tooltip statt mit einer Legende.
- Beute mit Würfelwerten: «2W6 GM» wird als Würfel erkannt (auch englisch 2d6), mit Durchschnitt und Knopf zum Würfeln.
- Artikel als eigener Dokumenttyp, in der Welt und in der Kampagne, mit den Kategorien des Elarion-Wikis (Allgemein, Geografie, Siedlung, Bauwerk, Reich, Person, Organisation, Volk, Kultur, Religion, Gottheit, Mythos, Brauch, Sprache, Titel, Beruf, Militär, Konflikt, Gegenstand, Material, Fahrzeug, Technik, Zauber, Naturgesetz, Dokument, Text, Plot, Bericht).
- Fraktion und Ort eines NSC verweisen auf Artikel (Kampagne oder Welt), nicht auf freien Text. Fehlt der Artikel, legt man ihn direkt aus dem Feld an. Die Verweise sind die Grundlage für die grafische Ansicht mit Drilldown.
- Initiative nach PHB 2024: Gleiche Monster teilen sich einen Wurf und handeln zusammen, benannte NSCs würfeln einzeln.
- Hintergrund mit dezentem, statischem Lichtverlauf (wie Magpie), in Dark und Light Mode.
- Spieler in der Agenten-App: Eine Kampagne, in der man mitspielt, öffnet sich im Studio mit den Modi Sessions, Charaktere, Kompendium (statt Planen, Leiten, Mitglieder). Der Assistent arbeitet dort mit Spieler-Rechten: Er sieht Gruppe, Sessions, Logs (Logs der Spielleitung erst nach der Session), freigegebene NSCs ohne Geheimnisse, Welt und Kompendium, aber keine Kampagnendokumente, Encounter, Pläne oder Vorbereitungsaufgaben. Er kann Logs unter dem eigenen Namen schreiben und bei Terminumfragen abstimmen.
- Die Rechte gelten im MCP-Server selbst, nicht nur in der Oberfläche: Jedes Werkzeug prüft die Rolle des Benutzers in der Kampagne, wie die HTTP-API. Fremde Kampagnen sind gesperrt.
- Der Agent eines Spielers hat keinen Dateizugriff (die Dateien im Workspace enthalten alle Geheimnisse) und läuft in einem eigenen, leeren Ordner.

- **Session als Ablauf:** Der Session-Plan ist ein Ausschnitt aus dem Szenen-Graphen der Plots: Startszene plus die Szenen, die realistisch drankommen. Leiten zeigt immer eine Szene (Vorlesetext, Ablauf, anwesende NSCs, aufdeckbare Hinweise, Encounter) und darunter die Übergänge. Der gespielte Weg wird als Pfad gespeichert, auch wenn er springt oder zurückgeht. Improvisierte Teile sind Notizen auf dem Pfad. Nicht gespielte Szenen bleiben im Plot. Aus dem Pfad entsteht ein Entwurf für den DM-Log.

## Entscheidungen

- Regelsysteme (2026-11-25, Prototyp): Das System hängt an der Kampagne (`ruleset`) und am Charakter (`system`). Kompendium-Einträge und Werteblöcke tragen ein `system` (D&D-Einträge ohne Feld gelten als D&D 2024). Im Client sehen Suche, Befehlsleiste und alle Auswahlen nur das Kompendium des Systems der aktiven Kampagne; Verweise lösen trotzdem über alles auf. Systemabhängige Seiten (Charakter-Erstellung und -Bogen, Werteblock-Editor, Schwierigkeit, Rundentracker) wählen ihre Variante nach dem System; die Mausritter-Teile liegen in `web/systems/mausritter` und `server/mausritter.ts`. Systemeigene Charakterdaten liegen in einem eigenen Objekt (`ch.mr`).
- Mausritter hat keine Schwierigkeitsberechnung im Regelbuch. Das Tool nutzt eine Faustregel (Runden, die die Gruppe braucht, gegen Runden, die die Gegner brauchen) und sagt das in der Oberfläche. Dazu Reaktionswurf und Moral, die im Regelbuch die Begegnung entscheiden.

- Kampagnen-Artikel haben beim Lesen und Bearbeiten dasselbe Layout: Text links, Metadaten rechts (Einordnung, Kommt von, Wie geht es weiter?, Unterartikel, Encounter). Der Szenen-Graph eines Plots steht unter dem Text, weil er Breite braucht.

- Plot und Szene teilen sich den Text: Der Plot fasst zusammen (worum es geht, Rahmen, Offenes), die Szene enthält alles, was man am Tisch braucht (Vorlesetext, Proben, Gegner, Beute, Varianten). Eine Szene ist ein Abschnitt, den man am Stück spielt, nicht jeder Absatz.
- Phasen sind Plots: Arc → Phase → Teil oder Quest → Szene.

- Reihenfolge: Jeder Artikel kann ein Feld `order` haben, die Position unter seinen Geschwistern. Ohne `order` gilt die bisherige Sortierung (Gruppe, dann Name). Geändert wird im Baum unter Planen durch Ziehen oder Alt+↑/↓, und zwar nur unter Geschwistern. Den Parent ändert «Gehört zu» im Editor.

- Leiten zeigt keinen Graph, sondern drei Spalten: Woher (genommener Weg markiert, andere Eingänge gedämpft), Jetzt, Wohin. Der Graph bleibt in der Plot-Ansicht zum Planen.

2026-11-23:

- Spieler können in mehreren Gruppen sein: ein Konto, mehrere Kampagnen.
- Eine Session kann in einer anderen Welt als die Kampagne spielen (siehe Ideen: Weltwechsel einer Session).
- Teilen von NSCs, Orten und Encountern zwischen Kampagnen derselben Welt: vorerst ausgeklammert. Sie gehören jeweils einer Kampagne.
- Offizielle Settings: Inhalte aus Quellenbüchern verlinkbar machen, wenn wir sie aus offizieller Quelle bekommen, ohne zu bezahlen. Sonst bleibt es bei Name, Notizen und Quellenangabe. Zu prüfen: Das SRD 5.2.1 (CC-BY) enthält nach meinem Stand Regeln, aber keine Setting-Inhalte wie Faerûn-Orte.
- Agenten-App: komplett eigenständig, keine Erweiterung von Magpie. Wir dürfen uns stark von Magpie inspirieren lassen und Code übernehmen.
- Mehrere Regelsysteme ja (z. B. Daggerheart, Shadowrun), zum Start nur D&D 5.5e (2024).
- One-Shots sind Kampagnen (Typ One-Shot), kein eigenes Konzept.
- Die App läuft lokal, dazu bauen wir einen Server (für Sync zwischen den Rechnern der Gruppe und für die WebApp). Die Architektur definieren wir später, wenn es konkret wird.

2026-11-24:

- Mehrzeilige Texte sind im ganzen System Markdown.
- Die Encounter-Schwierigkeit folgt dem DMG 2024 und rechnet mit den Charakteren, die am Encounter teilnehmen.
- Artikel-Kategorien wie im Elarion-Wiki, für Welt und Kampagne gleich.
- Die Agenten-App ist für alle Kampagnenmitglieder, nicht nur für die Spielleitung. Was jemand sieht und darf, hängt an der Rolle in der jeweiligen Kampagne, auch für den Agenten.

- Artikel sind die Grundstruktur für Welt und Kampagne: Kategorie plus Parent, wie in Elarion. Plot, Ort und Notiz sind Kategorien. Damit ist auch die Frage erledigt, ob «Artikel» den Typ «Ort» ersetzt: ja.

- Szenen bilden einen Graphen: Eine Szene hat Übergänge (Folgeszene plus Bedingung als Text). Übergänge dürfen über Plot-Grenzen gehen. Freie Szenen (ohne Übergänge, jederzeit anspringbar) sind erlaubt. Zustände wie «Hinweis gefunden» gibt es vorerst nicht, die Bedingung ist nur Text.
- Beim Leiten wird der gespielte Weg pro Session gespeichert (Szenen und improvisierte Notizen, in Reihenfolge). «Schritt zurück» macht den letzten Schritt rückgängig, ein Sprung zu einer anderen Szene wird als Schritt festgehalten.
- Importierte Dokumente bekommen ihren Parent aus dem Ordner wie in Elarion (alles in einem Arc gehört zum Plot des Arcs).

2026-11-26:

- Architektur festgelegt, siehe [02-architektur.md](02-architektur.md): Web-App (React + Vite) und Agenten-App (Electron + React) als npm Workspaces mit den Libs `design-system` und `shared`, Backend nach World Builder (Clean Architecture, Aspire, GraphQL/Relay, MCP) mit MongoDB, Login über Keycloak.

- Aufgabe von der Web-App ist die gleiche wie die der Agenten-App, nur ist die Agenten-App agentenunterstützt. Seiten und Fachkomponenten liegen deshalb in `@dm-tool/shared`.
- Kein BlockNote: Texte sind plain Markdown, bearbeitet mit CodeMirror 6, angezeigt mit react-markdown und eigener Auto-Verlinkung. Damit ist die Frage nach dem Editor für längere Texte erledigt.
- BFF der Web-App liegt in der API. Das Studio läuft auch unter Windows. Ein lokaler Cache im Studio (offline lesen am Spieltisch) wäre evtl. cool, ist aber nicht im Start-Scope.

2026-11-27:

- Kein Event Sourcing: Wir bleiben bei MongoDB mit Aggregaten als Dokumenten. Eine Versionsansicht pro Dokument bliebe trotzdem möglich (Snapshot pro Speichern).
- Deployment auf einem Kubernetes-Cluster, Infrastruktur-Setup mit Terraform. Es darf keine Breaking Changes geben, alles muss rolling migrierbar sein.
- CI wird GitHub Actions. MongoDB Atlas (Free Tier). Veraltete APIs werden abgebaut, sobald es zwei Wochen lang keine Nutzung mehr gab. Kubernetes-Anbieter wird DigitalOcean, ein eigener Hetzner-Rechner oder Bare Metal; bei Hetzner läuft auch MongoDB dort.

## Offene Fragen

- Generische Regelsysteme im richtigen Produkt: Wie viel lässt sich als Daten beschreiben (Attribute, Proben, Ressourcen, Inventar-Modell, Schwierigkeit), und was bleibt Code pro System? Wie kommen Regeldaten eines neuen Systems ins Tool (Import pro Regelwerk wie hier, oder ein Format, das Verlage oder die Community liefern)? Darf eine Welt mehrere Systeme haben (Elarion mit D&D und Mausritter)?
- Mausritter-Schwierigkeit: Reicht die Faustregel, oder lieber nur Hinweise (Kriegsbundgröße, Rüstung, Moral) ohne Einstufung?
- Szenen-Graph: Bei mehreren Abzweigungen aus einer Szene überlappen die Bedingungen der Pfeile. Kürzere Bedingungen schreiben, oder die Pfeile entlang der Layout-Punkte zeichnen?

- Server-Architektur (später, wenn es konkret wird): Was liegt lokal, was auf dem Server? Wie verträgt sich das mit Dateien als Quelle der Wahrheit (lokale Dateien + Sync, oder Server als Quelle und lokaler Cache)? Wie funktioniert es offline am Spieltisch?
- Agenten-App für Spieler: Brauchen Spieler eine eigene Agenten-CLI (Claude Code, Codex, Gemini) mit eigenem Abo, oder ist der Agent für sie optional und alles geht auch von Hand? Muss die App auf Windows laufen?
- Weltwechsel: nur pro Session, oder auch pro Arc bzw. Phase? Und können Gegenstände, NSCs oder Notizen aus der Gastwelt in die Heimatwelt «mitgenommen» werden?
- Wie kommen Inhalte von der Agenten-App in die WebApp: Freigabe pro Eintrag (wie `status: canon`), Sync über Git, oder eine gemeinsame Datenbank?
- Was braucht ein Spieler während der Session: nur den eigenen Charakter, oder auch eine geteilte Ansicht (z. B. Initiative-Reihenfolge, Handouts, Karte)? Wenn die Agenten-App auch für Spieler ist, gehört das dorthin und nicht in die WebApp.
- Welche Fragen darf der WebApp-Assistent beantworten, und wer trägt die Kosten?
- Verlauf und Rückgängig: reicht Git-Historie (bei Dateien als Quelle), oder braucht es eine Versionsansicht in der Oberfläche?
- Contributors: dürfen sie direkt veröffentlichen (`canon`), oder braucht es eine Freigabe durch den Owner (Review wie bei einem Pull Request)?
- Spieler-Logs: für die ganze Gruppe sichtbar, oder privat mit optionaler Freigabe? Darf der Spielleiter Spieler-Logs kommentieren oder als «kanonisch» markieren?
- Co-DM: teilen sich zwei Spielleiter eine Kampagne mit allen Geheimnissen?
- Welche offiziellen Settings gehören in die Startliste für D&D 5.5e, und welche sind mit «die neuen Settings» gemeint (z. B. die 2024/2025 neu aufgelegten)?
- Titelbilder: wo gespeichert (lokal neben den Dateien, auf dem Server), wie gross, und dürfen KI-generierte Bilder rein?
- Charaktere: Darf ein Charakter gleichzeitig in mehreren Kampagnen spielen (z. B. One-Shot neben der Hauptkampagne)? Reicht «zuweisen» zum Weiterspielen, oder soll es derselbe Charakter mit einer gemeinsamen Geschichte über mehrere Kampagnen sein? Und wenn die neue Kampagne ein anderes System hat (Konvertierung)? Wer darf einen Charakter töten bzw. in den Ruhestand schicken (Spieler, Spielleitung, beide)? Multiclassing von Anfang an?
- Mitglieder: Gibt es «Leser» bei Welten (nur lesen, nicht schreiben)? Darf eine Kampagne mehrere Spielleiter mit gleichen Rechten haben?
- Lizenz: Wer ist Lizenzinhaber (der Spielleiter, der die Bücher gekauft hat)? Reicht ein Haken pro Kampagne, oder braucht es einen Nachweis? Was passiert mit Inhalten, die ein Agent aus Buch-Inhalten geschrieben hat (z. B. ein NSC mit Buch-Wertekasten), wenn jemand ohne Freischaltung sie sieht?
- App-MCP: Welche Befehle braucht es wirklich (Navigation, Seitenpanel, Hervorheben, Initiative)? Darf der Agent Formulare vorbefüllen, oder nur zeigen? Ein Server für beides oder zwei getrennte?
- Agenten im Chat-Panel (headless, strukturiert) oder als echtes Terminal wie in Magpie (volle Agenten-Oberfläche, Rückfragen, Freigaben)?
- Plot statt Teil und Quest: Reicht ein Typ «Plot», oder braucht eine Quest eigene Felder (Auftraggeber, Belohnung, Status offen/erledigt)? Können Plots verschachtelt sein (Haupt-Plot mit Neben-Plots)?
- Werteblöcke: nur pro Kampagne, oder auch auf Welt-Ebene, damit mehrere Kampagnen derselben Welt sie teilen?
- Artikel der Kampagne und Artikel der Welt: Wann wird ein Kampagnen-Artikel (z. B. eine Fraktion, die nur in dieser Kampagne vorkommt) zum Welt-Artikel befördert?
- Weitere Verweisfelder: Sollen auch Beziehungen (NSC zu NSC) und die kategorie-spezifischen Felder aus Elarion (Herrscher, Hauptstadt, Sitz, Heimat …) Verweise werden?
- Codex und Gemini für Spieler: Dort lässt sich der Dateizugriff noch nicht sperren, deshalb vorerst nur Claude Code. Bei einer echten Architektur (Server als Quelle, lokale Kopie nur mit den freigegebenen Daten) löst sich das, weil der Rechner eines Spielers die Geheimnisse gar nicht erst hat.
- Szenen-Graph: Braucht es später Zustände statt Text-Bedingungen (Hinweis gefunden, NSC tot), damit der Graph zeigt, welche Wege noch offen sind? Sollen sich Szenen-Positionen im Graph von Hand verschieben lassen, oder reicht das automatische Layout?
- Hierarchie: Muss eine Szene immer Kind eines Plots sein, oder darf sie lose in der Kampagne hängen (heute erlaubt)? Neben-Plots sind möglich (Plot mit Plot als Parent), der Szenen-Graph eines Plots zeigt auch die Szenen seiner Neben-Plots.
