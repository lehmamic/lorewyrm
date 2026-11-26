# Review-Kommentare zum Prototyp

Erfasst im Review-Modus des Prototyps. Wird bei jeder Änderung neu geschrieben; Quelle ist `reviews.json`.
Umsetzen: Kommentar lesen, Element über Selektor, Komponente und Quelle finden, ändern, dann den Status auf `done` setzen (mit `resolution`).

## Offen (0)


## Erledigt (145)

### #1 Änderung: Das suchfeld darf etwas grösser sein
- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > button[aria-label="Befehlsleiste"]`
- Beschriftung: «Befehlsleiste»
- Text: «Suchen ⌘P»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:58`
- Von michael, 2026-11-23 14:08
- Umsetzung: Suchfeld im Studio-Kopf auf 380 px verbreitert, mit Platzhalter «Suchen oder Befehl…» (Studio.tsx, .cmd-trigger.wide).
### #2 Änderung: ich denke das könnte wie die projekt auswahl direkt rechts von den modus tabs sein, also e
ich denke das könnte wie die projekt auswahl direkt rechts von den modus tabs sein, also eher links im screen. muss das unter dashbaord dann sichtbar sein?

- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > div:nth-of-type(2) > div.switcher > button.switcher-btn`
- Text: «Die Wiederkehr Elarion · Spielleitung»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:42`
- Von michael, 2026-11-23 14:09
- Umsetzung: Kampagnen-Umschalter direkt rechts neben den Modus-Tabs. Nur noch in Planung und Session leiten sichtbar; Dashboard (über alle Kampagnen), Worldwriting (Welt statt Kampagne) und Settings zeigen ihn nicht.
### #3 Änderung: Das hat mir vorher besser gefallen mit den "assistenten" flaoting button
- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > button[aria-label="Agent ein- oder ausblenden"] > svg.lucide.lucide-panel-right`
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:59`
- Von michael, 2026-11-23 14:10
- Umsetzung: Header-Knopf entfernt; bei ausgeblendetem Agent erscheint wieder der schwebende Knopf «Assistent» unten rechts. Ausblenden weiterhin im Agent-Panel.
### #4 Änderung: das würde ich im profil nicht darstellen, das sollte im jeweiligen kontext drin sein
- Seite: `/studio/settings/profile` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.settings > div.settings-body > section > h3.set-h`
- Beschriftung: «Profil»
- Text: «Meine Rollen»
- Komponenten: StudioShell › SettingsPage › ProfileSection
- Quelle: `web/pages/Settings.tsx:76`
- Von michael, 2026-11-23 14:10
- Umsetzung: «Meine Rollen» aus der Profil-Seite und aus dem Profilmenü entfernt. Rollen stehen im Kontext: Kampagnen-Umschalter, Dashboard (Ich leite / schreibe mit / spiele mit), Welt-Seite.
### #5 Änderung: Das sollte baked in sein und kein setting
- Seite: `/studio/settings/appearance` (Studio), 2514×1245, dark
- Element: `div.settings > div.settings-body > section > div.set-card > div.set-row:nth-of-type(3) > div:nth-of-type(1) > div.set-label:nth-of-type(1)`
- Text: «Automatische Verlinkung»
- Komponenten: StudioShell › SettingsPage › AppearanceSection › Row
- Quelle: `web/pages/Settings.tsx:57`
- Von michael, 2026-11-23 14:11
- Umsetzung: Einstellung «Automatische Verlinkung» entfernt; Verlinkung ist immer an.
### #6 Änderung: ich kann das user menu nicht "kommentieren" (ich spreche hier von unserem "prototypen impr
ich kann das user menu nicht "kommentieren" (ich spreche hier von unserem "prototypen improvement feature"

- Seite: `/studio/settings/appearance` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > div.profile.down:nth-of-type(3) > button[aria-label="Profil und Einstellungen"] > span.avatar.user`
- Text: «M»
- Komponenten: StudioShell › ProfileMenu › Avatar
- Quelle: `web/components/Profile.tsx:29`
- Von michael, 2026-11-23 14:12
- Umsetzung: Menüs (Profil, Kampagnen-Umschalter) schliessen nicht mehr, wenn die Review-Leiste benutzt wird. Neu: ⌥⇧R schaltet den Review-Modus per Tastatur, ⌥-Klick bedient die Seite im Review-Modus normal (z. B. Menü öffnen, dann Einträge kommentieren).
### #7 Änderung: ich denke das braucht es nicht, ist ja in den settings drin
- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > div.profile.down:nth-of-type(2) > div[role="menu"] > button[role="menuitem"]`
- Text: «Agent Claude Code»
- Komponenten: StudioShell › ProfileMenu
- Quelle: `web/components/Profile.tsx:63`
- Von michael, 2026-11-23 14:17
- Umsetzung: Eintrag «Agent» aus dem Profilmenü entfernt; der Agent wird nur noch in den Einstellungen gewählt.
### #8 Änderung: das braucht es auch nicht, das konto wird durch ausloggen/einloggen definiert
- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > div.profile.down:nth-of-type(2) > div[role="menu"] > button[role="menuitem"]`
- Text: «Konto wechseln Prototyp»
- Komponenten: StudioShell › ProfileMenu
- Quelle: `web/components/Profile.tsx:66`
- Von michael, 2026-11-23 14:17
- Umsetzung: «Konto wechseln» entfernt. «Abmelden» führt auf einen Anmeldebildschirm (Platzhalter für Keycloak), dort wählt man im Prototyp ein Testkonto.
### #9 Änderung: dieneuen settings nicht vergessen. die settings sind auch system abhängig, ich möchte das 
dieneuen settings nicht vergessen. die settings sind auch system abhängig, ich möchte das system nicht auf dnd 5.5e einschränken, Geplant ist auch zB Shadowrun oder  Daggerheart, aber zum start konzentrieren wir uns auf dnd 5.5e.

- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(1) > select`
- Text: «Forgotten Realms (Faerûn) Eberron Greyhawk Exandria Ravenloft Planescape Dragonlance Spelljammer»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:202`
- Von michael, 2026-11-23 14:20
- Umsetzung: Regelsysteme eingeführt: D&D 5.5e (aktiv), Daggerheart und Shadowrun (geplant, sichtbar aber nicht wählbar für Kampagnen). Settings sind pro System hinterlegt, dazu «Anderes Setting…» mit freier Eingabe. Eigene Welten können mehrere Systeme haben (Elarion: D&D 5.5e + Daggerheart). Ins Brainstorming aufgenommen; welche «neuen Settings» gemeint sind, steht dort als offene Frage.
### #10 Änderung: Das sollte späte rauch wechselnbar/editierbar sein
- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(2)`
- Text: «Farbe»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:203`
- Von michael, 2026-11-23 14:21
- Umsetzung: Farbe von Welt und Kampagne jederzeit änderbar: «Welt bearbeiten» bzw. «Kampagne bearbeiten» in der Kontextleiste des Studios.
### #11 Änderung: EIn "Titelnbild "sollte auch möglich sein
- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(2)`
- Text: «Farbe»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:203`
- Von michael, 2026-11-23 14:21
- Umsetzung: Titelbild für Welten und Kampagnen: Upload beim Anlegen und im Bearbeiten-Dialog, ersetzt den Farbverlauf in Bannern und Karten. Im Brainstorming aufgenommen (offene Frage: Speicherort, Grösse, KI-Bilder).
### #12 Änderung: ich finde Planung Worldwritting Session Leiten noch etwas unübersichtlich, planlos unzusam
ich finde Planung Worldwritting Session Leiten noch etwas unübersichtlich, planlos unzusammenhängend da oben.

Grundsätzlich sind wir ja in einer kampagne (würde ich auch für one shots nehmen) und plane diese oder leite eine session in der kampagne, oder wir sind im workdlbuilding

- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top`
- Text: «DM Studio Dashboard Planung Worldwriting Session leiten Die Wiederkehr Elarion · Spielleitung Suchen oder Befehl… ⌘P M»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:56`
- Von michael, 2026-11-23 14:24
- Umsetzung: Studio-Navigation nach Kontext: oben Dashboard · Kampagnen · Worldbuilding. In einer Kampagne die Modi Planen und Leiten, im Worldbuilding die Welt mit Wiki. One-Shots laufen als Kampagnen. Ins Brainstorming aufgenommen.
### #13 Änderung: etwas detatched sollte es schon sein, es ist ja nicht auf dem gleichen level wie die ander
etwas detatched sollte es schon sein, es ist ja nicht auf dem gleichen level wie die anderen reiter, sondern eher eine "sub" auswahl, nicht?

- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > header.studio-top > div.studio-switcher:nth-of-type(2) > div.switcher > button.switcher-btn`
- Text: «Die Wiederkehr Elarion · Spielleitung»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:42`
- Von michael, 2026-11-23 14:25
- Umsetzung: Kampagnenauswahl in eine eigene, abgesetzte Kontextleiste unter den Bereichen verschoben (Unterauswahl), daneben die Modi Planen/Leiten und «Kampagne bearbeiten».
### #14 Änderung: Ich denke eine Welt kann theoretisch für mehrere regelsysteme gelten, denke das wäre eher 
Ich denke eine Welt kann theoretisch für mehrere regelsysteme gelten, denke das wäre eher auf ebene campaign erstelliung

- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(3)`
- Text: «Für welche Regelsysteme? D&D 5.5e (2024) Daggerheart · geplant Shadowrun · geplant Eine eigene Welt kann für mehrere Systeme gedacht sein. Z»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:194`
- Von michael, 2026-11-23 14:34
- Umsetzung: Systemwahl bei eigenen Welten entfernt (Anlegen und Bearbeiten); das System wird bei der Kampagne gewählt. Eigene Welten sind systemneutral, Elarion hat kein System mehr. Brainstorming angepasst.
### #15 Änderung: fielleicht eine textares (etwas grösser) grösse durch die ecke verstellbar (so wie in dem 
fielleicht eine textares (etwas grösser) grösse durch die ecke verstellbar (so wie in dem feld wo ich den kommentar eingebe)

- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(2) > input`
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:193`
- Von michael, 2026-11-23 14:34
- Umsetzung: Beschreibung ist jetzt ein grösseres Textfeld (4 Zeilen), in der Höhe an der Ecke ziehbar. Gilt auch für Pitch und den Bearbeiten-Dialog.
### #16 Änderung: Einfach "Beschreibung" wär allgemeiner oder?
- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > label:nth-of-type(2)`
- Text: «Ein Satz dazu (optional)»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:193`
- Von michael, 2026-11-23 14:35
- Umsetzung: Beschriftung «Beschreibung (optional)» statt «Ein Satz dazu».
### #17 Änderung: braucht es den teil noch?
- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > aside.preview-card > div.cover:nth-of-type(1)`
- Beschriftung: «Neue Welt»
- Text: «Eigene Welt Neue Welt»
- Komponenten: StudioShell › NewWorld
- Quelle: `web/pages/Create.tsx:204`
- Von michael, 2026-11-23 14:35
- Umsetzung: Vorschaukarte bei «Welt anlegen» entfernt, das Formular ist einspaltig.
### #18 Änderung: In dem fall finde ich es nüztzlich, da ofzizielle settings oft an ein regelwerk gebunden i
In dem fall finde ich es nüztzlich, da ofzizielle settings oft an ein regelwerk gebunden ist, fungiert hier aber eher als filter vermutlich

- Seite: `/studio/new/world` (Studio), 2514×1245, dark
- Element: `main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > div.form:nth-of-type(2) > label:nth-of-type(1) > select`
- Text: «D&D 5.5e (2024) Daggerheart (geplant) Shadowrun (geplant)»
- Komponenten: StudioShell › NewWorld › SettingPicker
- Quelle: `web/components/MetaEditor.tsx:98`
- Von michael, 2026-11-23 14:36
- Umsetzung: Beibehalten, als Filter beschriftet: «Regelsystem (filtert die Settings)». Im Brainstorming festgehalten.
### #19 Änderung: Den workflow ansatz finde ich cool
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > ol.stepper > li:nth-of-type(1)`
- Beschriftung: «Kampagne anlegen»
- Text: «1 Welt»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:66`
- Von michael, 2026-11-23 14:37
- Umsetzung: Keine Änderung nötig; im Brainstorming als bestätigt vermerkt (Anlegen als geführter Ablauf).
### #20 Änderung: Evtl bei neuer welt und offizielles setting dierkt die "weltenerstellung unten 1:1 überneh
Evtl bei neuer welt und offizielles setting dierkt die "weltenerstellung unten 1:1 übernehmen" ist ja das geliche oder

- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > div.form:nth-of-type(2) > label:nth-of-type(1)`
- Beschriftung: «Wo spielt die Kampagne?»
- Text: «Name der Welt»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:90`
- Von michael, 2026-11-23 14:38
- Umsetzung: Gemeinsamer Baustein WorldForm: «Neue eigene Welt» und «Offizielles Setting» im Kampagnen-Ablauf zeigen genau das Formular von «Neue Welt» (Name bzw. Setting, Beschreibung, Farbe, Titelbild).
### #21 Änderung: Diese karte daneben braucht es glaube ich nicht (bei allen schritten)
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > aside.preview-card > div.cover:nth-of-type(1)`
- Beschriftung: «deafd»
- Text: «Kampagne deafd Elarion»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:154`
- Von michael, 2026-11-23 14:39
- Umsetzung: Vorschaukarte im Kampagnen-Ablauf in allen Schritten entfernt.
### #22 Änderung: könnte auch mehrmals wöchentlich sein
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > div.form:nth-of-type(1) > div.row:nth-of-type(2) > label.grow:nth-of-type(1)`
- Beschriftung: «Wie oft spielt ihr?»
- Text: «Tag Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:138`
- Von michael, 2026-11-23 14:40
- Umsetzung: Wöchentlich: mehrere Wochentage wählbar (z. B. Dienstag und Donnerstag). Terminvorschläge rechnen damit.
### #23 Änderung: könnte auch mehrmals monatlich sein
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `main.studio-main > div.page.create > div.create-grid:nth-of-type(2) > div.panel.step-panel > div.form:nth-of-type(1) > div.row:nth-of-type(2) > label:nth-of-type(1)`
- Beschriftung: «Wie oft spielt ihr?»
- Text: «Woche 1. 2. 3. 4.»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:137`
- Von michael, 2026-11-23 14:40
- Umsetzung: Monatlich: mehrere Wochen wählbar (1.–4. und «Letzte»), z. B. 1. und 3. Sonntag. Terminvorschläge rechnen damit, alte Serientermine bleiben gültig.
### #24 Änderung: könnte auch sein das es mehre tage in der gleichen woche im monats rütmus gibt
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `main.studio-main > div.page.create > div.panel.step-panel:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(1) > div.chips.filter-chips > button:nth-of-type(1)`
- Beschriftung: «Wie oft spielt ihr?»
- Text: «1.»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:170`
- Von michael, 2026-11-23 14:47
- Umsetzung: Rhythmus ist jetzt eine Liste von Terminen. Monatlich hat jeder Termin eigene Wochen, z. B. 1. Woche Freitag und 1. Woche Samstag. Im Brainstorming aufgenommen.
### #25 Änderung: kömnte auch sein dass es zu verschiednen zeiten stattfindet
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.panel.step-panel:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(2) > input`
- Beschriftung: «Wie oft spielt ihr?»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:174`
- Von michael, 2026-11-23 14:47
- Umsetzung: Jeder Termin hat seine eigene Uhrzeit (z. B. Freitag 19:00, Samstag 14:00). «Weiterer Termin» fügt einen hinzu.
### #26 Änderung: auch hier können die zeiten unterschiedlich sein
- Seite: `/studio/new/campaign` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.panel.step-panel:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(3) > input`
- Beschriftung: «Wie oft spielt ihr?»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:174`
- Von michael, 2026-11-23 14:48
- Umsetzung: Gleich wie #25: Zeit pro Termin, auch im Monatsrhythmus. Terminvorschläge rechnen mit den einzelnen Zeiten; alte Serientermine bleiben gültig.
### #27 Änderung: das ist breiter als die header zeile
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.studio-switcher:nth-of-type(1) > div.switcher > button.switcher-btn`
- Text: «AAAA Elarion · Spielleitung»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:42`
- Von michael, 2026-11-23 14:48
- Umsetzung: Kampagnen-Umschalter in der Kontextleiste einzeilig und kompakt (32 px hoch), passt jetzt in die Leiste.
### #28 Änderung: da könnte man das gleiche design wie bei der kampagnen auswahl machen
- Seite: `/studio/write` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > select[aria-label="Welt wählen"]`
- Beschriftung: «Welt wählen»
- Text: «Elarion»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:91`
- Von michael, 2026-11-23 14:49
- Umsetzung: Welt-Auswahl im Worldbuilding im selben Design wie der Kampagnen-Umschalter: Farbpunkt, Name, Art, Menü gruppiert nach eigenen Welten und Settings, mit Rolle und «Neue Welt».
### #29 Änderung: vorher war es zu gross (grösser als die navbar) un djetzt ist es zu klein, mach es mal gle
vorher war es zu gross (grösser als die navbar) un djetzt ist es zu klein, mach es mal gleich hoch wie die navar. auch bi der weltenauswahl

- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.studio-switcher:nth-of-type(1) > div.switcher > button[aria-label="Kampagne wählen"]`
- Beschriftung: «Kampagne wählen»
- Text: «rr3r34r34r3 Elarion»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:53`
- Von michael, 2026-11-23 14:58
- Umsetzung: Kampagnen- und Welt-Umschalter in der Kontextleiste haben jetzt dieselbe Höhe (36 px) wie der Modus-Umschalter Planen/Leiten daneben.
### #30 Änderung: dazu müsste ih die terminvorschläge definieren können, und nicht fix 3, evtl default 3
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.session-edit > div.row:nth-of-type(2) > span.muted.small`
- Beschriftung: «Plan»
- Text: «3 Vorschläge · Abstimmung in der Web-App»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:295`
- Von michael, 2026-11-23 15:01
- Umsetzung: «Terminumfrage…» öffnet eine Einrichtung: Anzahl Vorschläge frei (Default 3, bis 10), vorbefüllt aus dem Serientermin, jedes Datum änderbar, eigene Daten ergänzbar. Im Brainstorming aufgenommen.
### #31 Änderung: was bedeutet idee? wa ist die idee dahinter?
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.session-edit > div.row:nth-of-type(2) > select[aria-label="Status"]`
- Beschriftung: «Status»
- Text: «Idee Terminumfrage Fix Gespielt»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:292`
- Von michael, 2026-11-23 15:02
- Umsetzung: «Idee» heisst jetzt «Entwurf». Neben dem Status steht, was er bedeutet: Entwurf (noch ohne Termin, Inhalt wird geplant), Terminumfrage, Geplant (statt «Fix»), Gespielt. Session-Lebenslauf im Brainstorming beschrieben.
### #32 Änderung: das klebt zu sehr an linken text
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.studio-head > div.context-bar > div.studio-switcher:nth-of-type(1) > div.switcher > button[aria-label="Kampagne wählen"] > span.grow.ellipsis:nth-of-type(2) > span.muted.xs`
- Text: «Elarion»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:56`
- Von michael, 2026-11-23 15:03
- Umsetzung: Abstand zwischen Name und Welt im Umschalter vergrössert (auch im Welt-Umschalter).
### #33 Änderung: Diese Status Kreise sind entwas unverständloich, cool, aber man sollte irgendwie wissen/le
Diese Status Kreise sind entwas unverständloich, cool, aber man sollte irgendwie wissen/lernen was sie bedeuten

- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.crud > div.crud-list:nth-of-type(1) > ul > li > button.tree-item > span.dot:nth-of-type(1)`
- Beschriftung: «Plan»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:279`
- Von michael, 2026-11-23 15:04
- Umsetzung: Status-Punkte haben einen Tooltip, und unter der Session-Liste steht eine Legende. Dasselbe für die Artikelstatus im Worldwriting (Freigegeben, Entwurf, Platzhalter, Veraltet).
### #34 Änderung: das kriegen wir etwas schöner hin oder? evtl kacheln oder sowas? Schönes design bitte
- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.row:nth-of-type(2) > label.row.small`
- Text: «Typ Szene Quest Ort Notiz Teil»
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:130`
- Von michael, 2026-11-23 15:06
- Umsetzung: Typ-Auswahl als Kacheln mit Icon und kurzer Erklärung: Szene, Quest, Ort, Teil, Notiz.
### #35 Änderung: da sollzten orte  von den session dokumenten, aber auch von der welt auswählbar sein
- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.npc-form:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(3) > input`
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:118`
- Von michael, 2026-11-23 15:06
- Umsetzung: Ort ist ein Feld mit Vorschlägen aus den Kampagnendokumenten (Typ Ort) und den Weltartikeln, freie Eingabe bleibt möglich. Im Brainstorming als Prinzip «Verknüpfen statt Freitext» aufgenommen.
### #36 Änderung: was ist die idee dahinter, die spiler gruppe ode rdie fraktion? Spielergruppe mpssen wir a
was ist die idee dahinter, die spiler gruppe ode rdie fraktion? Spielergruppe mpssen wir an der stelle wohl nicht angeben.

- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.npc-form:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(2)`
- Text: «Gruppe»
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:117`
- Von michael, 2026-11-23 15:07
- Umsetzung: Gemeint war die Gruppierung aus der Besetzung (z. B. «Die Krone der Intrige»), nicht die Spielergruppe. Feld heisst jetzt «Fraktion / Gruppierung», mit Erklärung darunter.
### #37 Änderung: Sollte auch auswählbar sein zb aus den items vom kompendium
- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.npc-form:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(10) > input`
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:118`
- Von michael, 2026-11-23 15:08
- Umsetzung: Beute schlägt Gegenstände aus dem Kompendium vor (DE/EN), mehrere als Liste, freie Eingabe bleibt möglich.
### #38 Änderung: wo ist in der agentenapp das kompendium hin? das ist hier genaus wichtig, wenn icht noch w
wo ist in der agentenapp das kompendium hin? das ist hier genaus wichtig, wenn icht noch wichtiger

- Seite: `/studio` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top > div.brand:nth-of-type(1) > b`
- Text: «Studio»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:68`
- Von michael, 2026-11-23 15:09
- Umsetzung: Kompendium als vierter Bereich im Studio: Dashboard · Kampagnen · Worldbuilding · Kompendium. Im Brainstorming aufgenommen.
### #39 Änderung: wenn dann sollten alle texte die mehr als einfach nur eine zeile sind markdown sein
- Seite: `/studio/session` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.run > div.run-grid:nth-of-type(2) > section.run-main > div.form > textarea[placeholder="z. B. Vex hat das Horn behalten · Renna erwähnt den Burgfels"]`
- Beschriftung: «z. B. Vex hat das Horn behalten · Renna erwähnt den Burgfelsen · Brannoc auf 0 T»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:488`
- Von michael, 2026-11-23 15:26
- Umsetzung: Alle mehrzeiligen Felder sind jetzt Markdown mit Vorschau (MdEditor, kompakte Variante mit MD-Umschalter): Live-Notizen, Logs, NSC-Felder, Pitch, Beschreibungen, Setting-Notizen; Anzeige überall über marked.
### #40 Änderung: Das ist am falschen  Ort, NSCs haben nichts mit Spielern zu tun
- Seite: `/studio/members` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.section-title:nth-of-type(4)`
- Beschriftung: «Mitglieder»
- Text: «NSCS MIT CHARAKTERBOGEN · 0»
- Komponenten: StudioShell › CampaignMembers
- Quelle: `web/pages/Members.tsx:94`
- Von michael, 2026-11-24 07:07
- Umsetzung: NSC-Charakterbögen sind aus der Mitgliederverwaltung entfernt. Sie hängen jetzt am NSC: im NSC-Editor unter dem Wertekasten «Charakterbogen anlegen» bzw. Link auf den bestehenden Bogen.
### #41 Änderung: Jetzt sind die Charaktere Global, aber global haben wir keine definiertes System. deshalb 
Jetzt sind die Charaktere Global, aber global haben wir keine definiertes System. deshalb eher in der kampagne. Tricky: Wie machen wir das, dass man zb eine neue kampagne macht in der charaktere weiter gespielt werden?

- Seite: `/studio/characters/char%3Akael-faer/build?step=0` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.assign-bar:nth-of-type(2) > select[aria-label="Kampagne"]`
- Beschriftung: «Kampagne»
- Text: «Keine Die Wiederkehr Zweite Runde Faerûn-Oneshot deafd AAAA rr3r34r34r3»
- Komponenten: StudioShell › CharacterBuilder
- Quelle: `web/pages/CharacterPages.tsx:135`
- Von michael, 2026-11-24 07:13
- Umsetzung: Charaktere gehören jetzt zu einer Kampagne (sie bestimmt das Regelsystem); ohne Kampagne kein Anlegen. Die Liste ist nach Kampagnen gruppiert. Weiterspielen: «Übernehmen» auf dem Bogen kopiert den Charakter in eine Kampagne mit demselben System (Herkunft bleibt vermerkt, Original optional in den Ruhestand). In den Mitgliedern gibt es pro Spieler «Aus früherer Kampagne übernehmen».
### #42 Änderung: das ist immer noch nicht alligned oder gleich gross wie die navar
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.studio-switcher:nth-of-type(1) > div.switcher > button[aria-label="Kampagne wählen"]`
- Beschriftung: «Kampagne wählen»
- Text: «rr3r34r34r3Elarion»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:53`
- Von michael, 2026-11-24 07:14
- Umsetzung: Ursache: die Auswahl hatte noch den Abstand aus der Seitenleiste (8px unten) und sass nicht mittig. Auswahl und Modi sind jetzt mittig und 34px hoch wie die Navigation.
### #43 Änderung: wo kann ich die termine für den poll eingeben?
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.session-edit > div.row:nth-of-type(2) > select[aria-label="Status"]`
- Beschriftung: «Status»
- Text: «Entwurf Terminumfrage Geplant Gespielt»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:346`
- Von michael, 2026-11-24 07:15
- Umsetzung: Status «Terminumfrage» öffnet jetzt die Einrichtung der Vorschläge. Während die Umfrage läuft, siehst du pro Vorschlag die Stimmen, kannst Vorschläge ergänzen, entfernen, einen Termin festlegen oder die Umfrage abbrechen.
### #44 Änderung: allhgemein, wir haben ein rythmus für die session eingegeben, wie widerspiegelt sich der h
allhgemein, wir haben ein rythmus für die session eingegeben, wie widerspiegelt sich der hier?

- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-list:nth-of-type(1) > button.btn.primary`
- Beschriftung: «Plan»
- Text: «Neue Session»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:328`
- Von michael, 2026-11-24 07:15
- Umsetzung: Über der Session-Liste steht der Spielrhythmus (ändern öffnet Kampagne bearbeiten mit Rhythmus-Editor) und die nächsten freien Termine; Klick legt eine Session an dem Termin an. «Neue Session» nimmt den nächsten freien Termin, die Umfrage schlägt freie Termine vor.
### #45 Änderung: NCSs sollten wie alle anderen "artikel" ein haupt content haben + halt diese speziefischen
NCSs sollten wie alle anderen "artikel" ein haupt content haben + halt diese speziefischen feldern zusätzlich. Alle felder die mehre zeilen haben sollen markdown sein. Das gild übrigens grundsätzlich im system

- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.row:nth-of-type(1) > span.badge:nth-of-type(1)`
- Text: «NSC»
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:154`
- Von michael, 2026-11-24 07:17
- Umsetzung: NSC-Editor: Rolle, Fraktion, Ort oben, dann Haupttext (Markdown), dann die NSC-Felder als kleine Markdown-Felder. Die Ansicht zeigt den Haupttext und rendert alle Felder als Markdown. Wertekasten über den neuen Picker (Kompendium oder eigener Werteblock).
### #46 Änderung: Kann mehrere sachen geben. + auch hier sollte auf mouse over die daten angezeigt werden
- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.crud-detail:nth-of-type(2) > div.item-editor > div.npc-form:nth-of-type(2) > div.form:nth-of-type(1) > label:nth-of-type(10) > div.suggest-input > input[aria-label="Beute"]`
- Beschriftung: «Beute»
- Komponenten: Plan › CrudList › ItemEditor › SuggestInput
- Quelle: `web/components/Editor.tsx:76`
- Von michael, 2026-11-24 07:19
- Umsetzung: Beute ist jetzt eine Liste: Gegenstände aus dem Kompendium als Chips mit Kurzversion beim Überfahren, oder freie Einträge (Enter). Alte Komma-Listen werden übernommen.
### #47 Änderung: braucht es den teil wirklich? können wir das nicht als "plot" abkürzen?  Ein Plot kann abe
braucht es den teil wirklich? können wir das nicht als "plot" abkürzen?  Ein Plot kann aber aus mehreren Scenen bestehen, denke ich. Quests sind einfach auch nur Plots oder?

- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div[aria-label="Typ des Dokuments"] > button[role="radio"]`
- Text: «Teil Kapitel einer Phase mit mehreren Szenen»
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:181`
- Von michael, 2026-11-24 07:22
- Umsetzung: «Teil» und «Quest» sind zum Typ «Plot» zusammengefasst (Handlungsstrang oder Quest, besteht aus Szenen). Szenen können einem Plot zugeordnet werden, der Plot listet seine Szenen. Offene Frage im Brainstorming: eigene Quest-Felder?
### #48 Änderung: Pro Encounter müsste ich ja definieren welche spieler daran teilnehmen, erst daraus kannst
Pro Encounter müsste ich ja definieren welche spieler daran teilnehmen, erst daraus kannst du die schwierigkeit berechnen

- Seite: `/studio/plan/encounters/enc%3Amwudasg2lqr` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.split > main.page > div > div.diff:nth-of-type(2) > div.row:nth-of-type(2) > b.rating`
- Text: «Niedrig»
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:113`
- Von michael, 2026-11-24 07:25
- Umsetzung: Pro Encounter wählst du die Teilnehmer (Chips «Dabei», Standard: alle aktiven Charaktere, Spieler ohne Bogen mit Gruppenstufe, NSC-Charaktere als Verbündete optional). Schwierigkeit und Initiative-Tracker rechnen damit.
### #49 Änderung: benutze hier die standard dnd encounter logik, die findest du im DMG 2024
- Seite: `/studio/plan/encounters/enc%3Amwudasg2lqr` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.split > main.page > div > div.diff:nth-of-type(2) > div.row:nth-of-type(2) > b.rating`
- Text: «Niedrig»
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:113`
- Von michael, 2026-11-24 07:25
- Umsetzung: Schwierigkeit nach DMG 2024: Budget = Summe der XP pro Charakter (Tabelle XP Budget per Character, Niedrig/Mittel/Hoch), Gegner-XP ohne Multiplikator; Bewertung Niedrig/Mittel/Hoch/Über Hoch. Auch im MCP.
### #50 Änderung: stand jetzt kann man nur standard monster / statt blocks hinzufügen. irgendwo müsste man a
stand jetzt kann man nur standard monster / statt blocks hinzufügen. irgendwo müsste man auch die Statt Blocks eingebbar machen. und zwar so dass man sie hier, aber auch bei den nscs verwenden könnte.

- Seite: `/studio/plan/encounters/enc%3Amwudasg2lqr` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.split > main.page > div > div.adder:nth-of-type(3) > div.search-field > input[aria-label="Monster oder NSC hinzufügen"]`
- Beschriftung: «Monster oder NSC hinzufügen»
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:140`
- Von michael, 2026-11-24 07:27
- Umsetzung: Neu: Werteblöcke unter Planen. Editor mit allen Feldern eines Wertekastens, HG → XP automatisch, Abschnitte in Markdown, Start als Kopie eines Kompendium-Monsters. Verwendbar im Encounter (Suche über NSCs, Werteblöcke, Monster) und als Wertekasten eines NSC.
### #51 Fehler: ich kann kein plot anlegen, der anlegen knopf ist immer disabled
- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `#root`
- Text: «PROTOTYP Web-App · Gruppe Agenten-App · Studio ⌘P Befehlsleiste · ⌘⇧P Befehle Kommentieren Reviews DM Studio Dashboard Kampagnen Worldbuildi»
- Von michael, 2026-11-24 08:02
- Umsetzung: Anlegen funktioniert (getestet mit einem Plot); der Knopf ist nur ohne Titel gesperrt. Neu: Fokus springt beim Anlegen direkt ins Titelfeld, das Titelfeld ist als Eingabe erkennbar, und neben dem gesperrten Knopf steht «Zuerst einen Titel eingeben».
### #52 Änderung: das würde ich nicht hier machen, wenn wir globale charaktere haben, dann sollte die zuweis
das würde ich nicht hier machen, wenn wir globale charaktere haben, dann sollte die zuweisung in den kampagnen sein und nicht hier

- Seite: `/studio/characters/char%3Amwuf21whbdf/build` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.assign-bar:nth-of-type(2)`
- Beschriftung: «Neuer Charakter»
- Text: «Kampagne Die Wiederkehr Zweite Runde Faerûn-Oneshot deafd AAAA rr3r34r34r3 D&D 2024 Gehört Michael Texst NSC (nur Spielleitung)»
- Komponenten: StudioShell › CharacterBuilder
- Quelle: `web/pages/CharacterPages.tsx:160`
- Von michael, 2026-11-24 08:12
- Umsetzung: Keine Kampagnenauswahl mehr im Erstellungs-Ablauf. Zugewiesen wird in der Kampagne im neuen Modus «Charaktere».
### #53 Änderung: Globale Charaktere sollten immer dem eingeloggten benutzer gehören. Wenn der SL Charaktere
Globale Charaktere sollten immer dem eingeloggten benutzer gehören. Wenn der SL Charaktere für einen anderen Benutzer erstellt oder zuweist, sollten die unte der kampagne sein. Ich denke da baucht es evtl auch noch ein nav punkt charaktere

- Seite: `/studio/characters/char%3Amwuf21whbdf/build` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top > nav.studio-tabs > a:nth-of-type(4)`
- Text: «Charaktere»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:78`
- Von michael, 2026-11-24 08:14
- Umsetzung: Oben «Meine Charaktere»: nur die eigenen Charaktere, nach System gruppiert, mit Kampagne oder «Keiner Kampagne zugewiesen». In der Kampagne neuer Modus «Charaktere» (/studio/party): pro Spieler die zugewiesenen Charaktere; Spieler weisen eigene zu, die Spielleitung erstellt Charaktere für Spieler direkt in der Kampagne oder weist freie zu. Von der SL erstellte Charaktere sind beim Spieler als «von SL in Kampagne erstellt» markiert.
### #54 Änderung: Wenn wir globale charaktere haben, müssten wir bei der charakter erstellung definieren für
Wenn wir globale charaktere haben, müssten wir bei der charakter erstellung definieren für welches system

- Seite: `/studio/characters/char%3Amwuf21whbdf/build` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.assign-bar:nth-of-type(2)`
- Beschriftung: «Neuer Charakter»
- Text: «Kampagne Die Wiederkehr Zweite Runde Faerûn-Oneshot deafd AAAA rr3r34r34r3 D&D 2024 Gehört Michael Texst NSC (nur Spielleitung)»
- Komponenten: StudioShell › CharacterBuilder
- Quelle: `web/pages/CharacterPages.tsx:160`
- Von michael, 2026-11-24 08:15
- Umsetzung: Neuer Charakter startet mit der Wahl des Regelsystems (vorerst nur D&D 2024 aktiv). In einer Kampagne erstellt, gilt automatisch deren System. Zuweisen nur in Kampagnen mit gleichem System.
### #55 Änderung: auch das kompendium ist doch regelsystem speziefisch, auf dieser globalen ebene haben wir 
auch das kompendium ist doch regelsystem speziefisch, auf dieser globalen ebene haben wir kein spezifiziertes system, deshalb sollte das kompendium auf kampagnen ebene sein

- Seite: `/studio/compendium/spell` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top > nav.studio-tabs > a:nth-of-type(5)`
- Text: «Kompendium»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:78`
- Von michael, 2026-11-24 08:18
- Umsetzung: Das Kompendium ist kein globaler Bereich mehr, sondern ein Modus der Kampagne (Kopf zeigt Kampagne und System). Alte Links /studio/compendium/... funktionieren weiter, ⌘P hat Befehle dafür.
### #56 Änderung: der ganze block evtl auf gleicher höhe wie das hauptfeld, das layout wirkt verzerrt. und m
der ganze block evtl auf gleicher höhe wie das hauptfeld, das layout wirkt verzerrt. und mach die scrolbar hier weg, wenn dann sollte die ganze seite (also der ganze artikel editor) scrollen

- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form`
- Text: «Rolle (Zeile unter dem Namen) Fraktion / Gruppierung Zugehörigkeit, z. B. «Stadtwache» oder «Die Krone der Intrige». Ordnet den NSC im Bezie»
- Komponenten: StudioShell › Plan › CrudList › ItemEditor
- Quelle: `web/components/Editor.tsx:203`
- Von michael, 2026-11-24 08:20
- Umsetzung: Titel geht über beide Spalten, darunter beginnen Hauptfeld und Metadaten auf gleicher Höhe. Die Metadaten-Spalte hat keine eigene Scrollbar mehr, der ganze Editor scrollt; das Hauptfeld streckt sich auf die Höhe der Metadaten.
### #57 Änderung: macht es sinn quasi für jede fertigkeit eine "zeile hinzuzufügen? Jede Zeile hat zwei feld
macht es sinn quasi für jede fertigkeit eine "zeile hinzuzufügen? Jede Zeile hat zwei felder, Fertigkeit + Wert?

- Seite: `/studio/plan/statblocks/statblock%3Aneuer-werteblock-eb17` (Studio), 2514×1245, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.sb-edit > div.sb-grid:nth-of-type(2) > div.form.sb-form:nth-of-type(1) > div.sb-row:nth-of-type(4) > label:nth-of-type(1)`
- Text: «Fertigkeiten»
- Komponenten: StudioShell › Plan › StatBlocks › StatBlockEditor
- Quelle: `web/components/StatBlock.tsx:179`
- Von michael, 2026-11-24 08:23
- Umsetzung: Fertigkeiten sind jetzt Zeilen: Fertigkeit (Auswahl) + Bonus. Der Bonus wird aus Attribut + Übungsbonus nach HG vorgeschlagen und bleibt änderbar, Umschalter Übung/Expertise. Gespeichert wie bisher als Text, bestehende Werte werden übernommen.
### #58 Änderung: Macht es sinn als read modus nur den werte kasten der jetzt rechts ist anzuzeigen (wie bei
Macht es sinn als read modus nur den werte kasten der jetzt rechts ist anzuzeigen (wie bei den NSCs udn dann edit zu drücken um zu den input feldern zu kommen?

- Seite: `/studio/plan/statblocks/statblock%3Aneuer-werteblock-eb17` (Studio), 2514×1245, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2)`
- Text: «HG 1/2 · 100 XP Grösse Winzig Klein Mittelgroß Groß Riesig Gigantisch Kreaturentyp Gesinnung RK TP TP-Formel Bewegungsrate HG 0 (10 XP) 1 (2»
- Komponenten: StudioShell › Plan › StatBlocks
- Quelle: `web/components/StatBlock.tsx:130`
- Von michael, 2026-11-24 08:24
- Umsetzung: Werteblöcke öffnen im Lesemodus (nur der gerenderte Wertekasten plus Notizen), «Bearbeiten» zeigt die Felder, «Fertig» zurück. Neue oder kopierte Werteblöcke öffnen direkt im Bearbeiten. Abschnitte und Notizen sind jetzt Markdown-Felder.
### #59 Änderung: ic glaueb das sollte nicht ein so hässliches js popup sein, mach ein schönes design. Plus 
ic glaueb das sollte nicht ein so hässliches js popup sein, mach ein schönes design. Plus es sollte aich ein Lookup in die items beeinhalten, abe auch freitext erlauben. Würfelwerte sollten erkannt werden. zb 1W6 oder auf en 1D6

- Seite: `/studio/plan/encounters` (Studio), 2514×1245, dark
- Element: `table.list.combatants > tbody > tr:nth-of-type(1) > td.small:nth-of-type(4) > button[aria-label="Beute hinzufügen"] > svg.lucide.lucide-plus > path:nth-of-type(1)`
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:155`
- Von michael, 2026-11-24 08:26
- Umsetzung: Kein Browser-Popup mehr: «+» öffnet ein kleines Panel mit Suche in den Gegenständen des Kompendiums und freiem Text. Würfelwerte werden erkannt (1W6, 2d6+1 → 2W6+1, mit Durchschnitt) und als Würfel-Chip mit «würfeln» angezeigt. Gegenstände zeigen beim Überfahren die Kurzversion.
### #60 Änderung: auch hier, was bedeuten diese fabrn status kreisel? evtl mit mouseover erklären oder so?
- Seite: `/studio/plan/encounters` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.split > nav.side > ul > li:nth-of-type(1) > button.tree-item > span.dot:nth-of-type(1)`
- Komponenten: StudioShell › Plan › Encounters
- Quelle: `web/pages/Encounters.tsx:49`
- Von michael, 2026-11-24 08:27
- Umsetzung: Die Punkte zeigen die Schwierigkeit nach DMG 2024; beim Überfahren erscheint «Schwierigkeit: Hoch · 450 XP».
### #61 Änderung: evtl mit mouseover erklären anstelle einer legende?
- Seite: `/studio/plan` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.crud > div.crud-list:nth-of-type(1) > ul > li:nth-of-type(1) > button.tree-item > span[aria-label="Terminumfrage"]`
- Beschriftung: «Terminumfrage»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:378`
- Von michael, 2026-11-24 08:27
- Umsetzung: Legende entfernt; der Status-Punkt jeder Session erklärt sich beim Überfahren (Name und Bedeutung).
### #62 Änderung: das brauchstz du hier nicht zu erwähnen
- Seite: `/studio/characters/char%3Amwugwi8ihzn/build` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.assign-bar:nth-of-type(2) > span.muted.small:nth-of-type(2)`
- Beschriftung: «Neuer Charakter»
- Text: «Keiner Kampagne zugewiesen. Das geschieht in der Kampagne unter «Charaktere».»
- Komponenten: StudioShell › CharacterBuilder
- Quelle: `web/pages/CharacterPages.tsx:182`
- Von michael, 2026-11-24 09:20
- Umsetzung: Hinweis im Charakter-Builder entfernt.
### #63 Änderung: Dazu müsste es eigentlich auch ein Artikel Type geben. Für das Elarion Wicki gibt es das e
Dazu müsste es eigentlich auch ein Artikel Type geben. Für das Elarion Wicki gibt es das eigentlich schon. Kann man in worldbuzilding aber auch bei Kampagnen Artikel mit berkücksichtigen. (Es gibt in Elarion (DND World) Artikel Categories, die wir hier übernehmen können / Sollten.

- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(2)`
- Text: «Fraktion / Gruppierung Zugehörigkeit, z. B. «Stadtwache» oder «Die Krone der Intrige». Ordnet den NSC im Beziehungsgraphen ein.»
- Komponenten: Plan › CrudList › EntityView › ItemEditor
- Quelle: `web/components/Editor.tsx:206`
- Von michael, 2026-11-24 09:22
- Umsetzung: Neuer Dokumenttyp «Artikel» mit den Kategorien des Elarion-Wikis (28, gleiche Labels), auch im Welt-Artikel-Editor. Fraktion ist jetzt ein Artikel-Lookup (Kampagne + Welt), Organisationen zuerst; fehlt der Artikel, lässt er sich direkt anlegen.
### #64 Änderung: das sollte ja dann auch ein artikel lookuop sein, wir wollen die ganzen sachen ja schlusse
das sollte ja dann auch ein artikel lookuop sein, wir wollen die ganzen sachen ja schlussendlich graohisch mit drilldown anzeigen

- Seite: `/studio/plan/npcs` (Studio), 2514×1245, dark
- Element: `div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(3) > div.suggest-input > input[aria-label="Ort"]`
- Beschriftung: «Ort»
- Komponenten: CrudList › EntityView › ItemEditor › SuggestInput
- Quelle: `web/components/Editor.tsx:126`
- Von michael, 2026-11-24 09:23
- Umsetzung: Ort ist ein Artikel-Lookup (Orte/Artikel der Kampagne + Welt-Artikel, Geografie/Siedlung/Bauwerk/Reich zuerst). Gespeichert wird Name + Verweis (locationRef/groupRef), die NSC-Ansicht verlinkt den Artikel; Grundlage für den Drilldown im Graph.
### #65 Änderung: stimmt auch nicht ganz mit den dnd regeln überein. Monster vom gleichen tyop haben die gle
stimmt auch nicht ganz mit den dnd regeln überein. Monster vom gleichen tyop haben die gleiche initiative

- Seite: `/studio/plan/encounters` (Studio), 2514×1245, dark
- Element: `div.plan > div.plan-body > div.split > main.page > div > div.empty:nth-of-type(5) > button.btn.primary`
- Text: «Initiative würfeln»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:243`
- Von michael, 2026-11-24 09:30
- Umsetzung: Gleiche Monster (gleicher Werteblock) teilen sich einen Initiative-Wurf und handeln zusammen (PHB 2024); «Weiter» überspringt die Gruppe, Initiative ändern gilt für alle der Gruppe. Benannte NSCs würfeln einzeln.
### #66 Änderung: warum braucht es hier zwei kacheln ineinander?
- Seite: `/studio/plan/statblocks` (Studio), 2514×1245, dark
- Element: `main.studio-main > div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.sb-read > div.sb-read-block:nth-of-type(2)`
- Text: «Test Werteblock Mittelgroß Humanoide, neutral RK 12 Initiative +0 (10) TP 11 (2W8+2) Bewegungsrate 9 m Attribut Wert MOD RW STÄ 10 +0 +0 GES»
- Komponenten: StudioShell › Plan › StatBlocks › StatBlockEditor
- Quelle: `web/components/StatBlock.tsx:192`
- Von michael, 2026-11-24 09:30
- Umsetzung: Äussere Kachel entfernt, der Werteblock ist nur noch eine Kachel.
### #67 Änderung: AUch hier (du kannst dir das als generelle regel im agent.md merken) haben wir eine refere
AUch hier (du kannst dir das als generelle regel im agent.md merken) haben wir eine referenz ins kompendium, überall wo wir das haben zeigen wir automatisch eine verlinkung und bei mousehover ein pupup mit der kurzvesion

- Seite: `/studio/plan/encounters` (Studio), 2514×1245, dark
- Element: `a[data-ref="rule:BlindedCondition"]`
- Text: «Blind»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:272`
- Von michael, 2026-11-24 09:57
- Umsetzung: Generelle Regel: jede Referenz (data-ref bzw. <Ref>) bekommt über einen globalen RefLayer Hover-Popup mit Kurzversion und Klick ins Seitenpanel. Zustände, Werteblöcke, NSCs, Beute, Zauber, Dokument-Links umgestellt. Regel in prototype/AGENTS.md festgehalten.
### #68 Änderung: das gilt auch für die werte kasten. ich würde vorschlagen, wenn wir hier auf so eine verli
das gilt auch für die werte kasten. ich würde vorschlagen, wenn wir hier auf so eine verlinkung klicken (auch die zustände), dann wird er hier in einer art side lane aufgemacht, so dass man den fokus nicht verliert

- Seite: `/studio/plan/encounters` (Studio), 2514×1245, dark
- Element: `main.page > div > div.tracker:nth-of-type(5) > div.combatant.side-enemy:nth-of-type(4) > div.cname:nth-of-type(1) > div.small:nth-of-type(1) > a`
- Text: «Bandit»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:271`
- Von michael, 2026-11-24 09:58
- Umsetzung: Werteblöcke und Zustände im Tracker und in der Planung sind Referenzen mit Hover. Klick öffnet das Seitenpanel im Studio jetzt als eigene Spalte neben der Arbeit statt als Overlay, der Tracker bleibt sichtbar.
### #69 Änderung: markdown sollte mit der extended version umgehen könne, zb [] sollte eine checkobox ergebe
markdown sollte mit der extended version umgehen könne, zb [] sollte eine checkobox ergeben glaube ih

- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > div.doc-main > div.md-editor > textarea[placeholder="Worum geht es in diesem Plot? Auftraggeber, Ziel, Verlauf, B"]`
- Beschriftung: «Worum geht es in diesem Plot? Auftraggeber, Ziel, Verlauf, Belohnung.»
- Komponenten: CrudList › EntityView › ItemEditor › MdEditor
- Quelle: `web/components/Editor.tsx:51`
- Von michael, 2026-11-24 10:00
- Umsetzung: Markdown ist überall GitHub-Markdown (Tabellen, Durchgestrichen, Aufgaben). [] / [ ] / [x] am Zeilenanfang werden Checkboxen; in der Vorschau anklickbar, das schreibt zurück in den Text.
### #70 Änderung: Wie kommen jetzt die encounters da rein?
- Seite: `/studio/plan/docs` (Studio), 2514×1245, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor`
- Text: «Dokument Assistent fragen Schreiben Vorschau Markdown · Namen werden in der Vorschau automatisch verlinkt Typ Plot Handlungsstrang oder Ques»
- Komponenten: Plan › CrudList › EntityView › ItemEditor
- Quelle: `web/components/Editor.tsx:216`
- Von michael, 2026-11-24 10:00
- Umsetzung: Encounter gehören zu einem Plot, einer Szene oder einem Ort (enc.doc). Das Dokument zeigt seine Encounter (ein Plot auch die seiner Szenen) in Ansicht und Editor: neu anlegen, bestehende verknüpfen oder lösen. Im Encounter selbst gibt es «Gehört zu». Auch per MCP create_encounter(doc).
### #71 Änderung: drehe es um, im fokus steht der charakter.
drehe es um, im fokus steht der charakter.

Füge noch hinzu, dass ich hier ein unassigned charakter erstellen kann (der noch niemandem gehört) und später assignen kann. Auch möchte ih charaktere unsassignen (dann gehören sie der kampagne)

- Seite: `/studio/party` (Studio), 2514×1245, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.party-list:nth-of-type(2) > section.party-row:nth-of-type(1)`
- Text: «A Anna Spieler L Liora Cleric 1 Aktiv Charakter zuweisen Charakter für Anna erstellen»
- Komponenten: StudioShell › PartyCharacters
- Quelle: `web/pages/Party.tsx:82`
- Von michael, 2026-11-24 11:14
- Umsetzung: Seite dreht sich um den Charakter: Karten pro Charakter mit Spieler-Auswahl. «Neuer Charakter» legt einen Charakter ohne Spieler an (gehört der Kampagne); Spieler zuweisen oder auf «niemand» zurücksetzen per Auswahl (neuer Endpunkt /api/characters/owner). Darunter die Spieler mit Holen/Erstellen.
### #72 Änderung: kriegen wir das ohne horizontale scrollbar hin?
- Seite: `/studio/plan` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-list:nth-of-type(1)`
- Beschriftung: «Plan»
- Text: «Spielrhythmus ändern Im Monat: 1. Sonntag 14:00 und 2. Samstag 14:00 Nächste freie Termine So., 6. Dez., 14:00 Sa., 12. Dez., 14:00 So., 3. »
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:376`
- Von michael, 2026-11-24 17:25
- Umsetzung: Ursache war der unsichtbare Tooltip am Status-Punkt (data-tip, bis 260px breit), der auch versteckt Platz belegte. Tooltips existieren jetzt nur noch beim Hover; die Liste scrollt zusätzlich nie horizontal.
### #73 Änderung: da hast du die mousover popups für die status bubbles vergessen
- Seite: `/studio/write` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.crud.write > div.crud-list:nth-of-type(1) > div.legend-list:nth-of-type(2)`
- Text: «Freigegeben Entwurf Platzhalter Veraltet»
- Komponenten: StudioShell › Write
- Quelle: `web/pages/Studio.tsx:485`
- Von michael, 2026-11-24 17:29
- Umsetzung: Legende im Worldbuilding und die Status-Punkte der Artikel (Studio und Welt-Wiki) zeigen beim Hover, was der Status bedeutet. Gleich auch für den Session-Status neben der Auswahl und den «bearbeitet»-Punkt. Texte zentral in lib.tsx (ARTICLE_STATUS_INFO).
### #74 Änderung: Diese ## Offen inhalte würde sich ja auch gut als planungs todo liste in der side bar mach
Diese ## Offen inhalte würde sich ja auch gut als planungs todo liste in der side bar machen, ich glaube bei den scenen haben/hatten wir das schon mal

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > div.doc-main > div.md-editor > textarea[placeholder="Worum geht es in diesem Plot? Auftraggeber, Ziel, Verlauf, B"]`
- Beschriftung: «Worum geht es in diesem Plot? Auftraggeber, Ziel, Verlauf, Belohnung.»
- Komponenten: CrudList › EntityView › ItemEditor › MdEditor
- Quelle: `web/components/Editor.tsx:52`
- Von michael, 2026-11-24 19:40
- Umsetzung: Der Abschnitt «## Offen» eines Artikels erscheint oben in der Seitenleiste des Editors als Planungs-Todo-Liste: abhaken (schreibt [x] in den Text), entfernen, neue Punkte hinzufügen (legt den Abschnitt bei Bedarf an).
### #75 Änderung: ich glaube so wie es jetzt gemacht ist, könnten wir die kategorie in ein dropdown packen, 
ich glaube so wie es jetzt gemacht ist, könnten wir die kategorie in ein dropdown packen, aber die einzelnen items sollte so gestaltet sein wie jetzt die cards, wäre mega sexy

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > div[aria-label="Kategorie des Artikels"] > button[role="radio"]`
- Text: «Plot Handlungsstrang oder Quest, besteht aus Szenen»
- Komponenten: Plan › CrudList › EntityView › ItemEditor
- Quelle: `web/components/Editor.tsx:336`
- Von michael, 2026-11-24 19:42
- Umsetzung: Kategorie ist jetzt ein Dropdown: die aktuelle Kategorie als Karte, aufgeklappt alle Kategorien als Karten mit Icon und Beschreibung (Esc oder Klick daneben schliesst).
### #76 Änderung: die icons stimmen nicht mit der category auswahl überein
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.crud-list:nth-of-type(1) > ul > li:nth-of-type(4) > button.tree-item > span.kind:nth-of-type(1) > svg.lucide.lucide-file-text > path:nth-of-type(2)`
- Komponenten: StudioShell › Plan › CrudList › KindIcon
- Quelle: `web/components/Icon.tsx:29`
- Von michael, 2026-11-24 19:55
- Umsetzung: Die Liste zeigt pro Artikel das Icon seiner Kategorie (Plot, Szene, Ort, Artikel, Notiz), dieselben Icons wie in der Kategorie-Auswahl.
### #77 Änderung: die offenen punkte müssen da nicht zu oberst sein, eher zu unterst, und si empssen nicht m
die offenen punkte müssen da nicht zu oberst sein, eher zu unterst, und si empssen nicht mit ins dokument

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > div.open-todos:nth-of-type(1) > div.meta-sep:nth-of-type(1)`
- Text: «OFFEN · 1 VON 1»
- Komponenten: CrudList › EntityView › ItemEditor › OpenTodos
- Quelle: `web/components/Editor.tsx:254`
- Von michael, 2026-11-24 19:56
- Umsetzung: Offene Punkte stehen jetzt zuunterst in der Seitenleiste und sind ein eigenes Feld, nicht mehr Teil des Textes. Bestehende «## Offen»-Abschnitte werden aus dem Text genommen und als Liste übernommen. Auch in der Lese-Ansicht abhakbar.
### #78 Änderung: währe cool wenn man hier gerade eine leer scene benannte erstellen könnte,
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(3) > div.transitions > div.transition-row:nth-of-type(2) > div.row > select[aria-label="Folgeszene 2"]`
- Beschriftung: «Folgeszene 2»
- Text: «Jorik holt sie ab Die Kaserne und die Gräfin Veyrick erklärt die Lage Edric Varne und die Schneise Schreie über dem Wasser Die Flussmäuse Be»
- Komponenten: CrudList › EntityView › ItemEditor › TransitionsInput
- Quelle: `web/components/Editor.tsx:312`
- Von michael, 2026-11-24 19:57
- Umsetzung: In «Wie geht es weiter?» gibt es im Auswahlfeld «+ Neue leere Szene…» und den Knopf «Neue Szene als Folge»: Titel eingeben, die leere Szene wird im selben Plot angelegt und gleich verknüpft.
### #79 Änderung: auch hier müsste man es sortieren können
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(3)`
- Text: «Wie geht es weiter? → Jorik holt sie ab Die Kaserne und die Gräfin Veyrick erklärt die Lage Edric Varne und die Schneise Schreie über dem Wa»
- Komponenten: Plan › CrudList › EntityView › ItemEditor
- Quelle: `web/components/Editor.tsx:435`
- Von michael, 2026-11-24 19:57
- Umsetzung: Folgeszenen lassen sich per Ziehen am Griff oder mit Alt+↑/↓ im Bedingungsfeld umsortieren.
### #80 Änderung: können wir hie nicht gerade die gleiche darstellung wie in der selektion nehmen, die sieht
können wir hie nicht gerade die gleiche darstellung wie in der selektion nehmen, die sieht super aus

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `article[data-id="doc:der-wagen-steckt-fest-cbxe"] > div.doc-editor.doc-read > aside[aria-label="Metadaten"] > div.meta-kv:nth-of-type(2)`
- Text: «Kategorie Szene»
- Komponenten: Plan › CrudList › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:118`
- Von michael, 2026-11-24 19:58
- Umsetzung: Die Lese-Ansicht zeigt die Kategorie als dieselbe Karte wie in der Auswahl (Icon, Name, Unterkategorie).
### #81 Änderung: wäre cool wenn man "teilbäume" collapse/expand könnte, evtl irgendwo auch ein collabs/expa
wäre cool wenn man "teilbäume" collapse/expand könnte, evtl irgendwo auch ein collabs/expand all

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-list:nth-of-type(1)`
- Beschriftung: «Der Wagen steckt fest»
- Text: «Neu Alle Plots Szenen Orte Artikel Notizen Arc 1: Die eingesperrte Stadt Plot Phase 1: Greyford Plot Die Strasse nach Greyford Plot Intro Sz»
- Komponenten: StudioShell › Plan › CrudList
- Quelle: `web/pages/Studio.tsx:304`
- Von michael, 2026-11-24 19:59
- Umsetzung: Teilbäume lassen sich mit dem Pfeil vor dem Icon auf- und zuklappen; oben «Alle aufklappen» und «Alle zuklappen». Der Zustand wird pro Kampagne gemerkt.
### #82 Änderung: bei der start scene die selektiert ist, wenn woher jetzt und wohin jeweils nur eine scene 
bei der start scene die selektiert ist, wenn woher jetzt und wohin jeweils nur eine scene enthalten sind die scenen boxen unten abgeschnitten (nur visuelles problem)

- Seite: `/studio/session/sess%3A1` (Studio), 2514×1243, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.run > div.run-grid:nth-of-type(2) > section.run-main > div.next-bar > div.flow:nth-of-type(2)`
- Beschriftung: «Intro»
- Text: «WOHER Start JETZT Intro Szene WOHIN 1 Das rechte Hinterrad sackt weg Der Wagen steckt fest»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:669`
- Von michael, 2026-11-24 20:01
- Umsetzung: Der Scroll-Bereich von Woher/Jetzt/Wohin schnitt die unterste Pixelreihe der Boxen ab; er hat jetzt etwas Luft, Rahmen und Fokusrand bleiben sichtbar.
### #83 Änderung: können wir die live notizen auch in eine seitenleiste verfrachten? so muss ich als dm daue
können wir die live notizen auch in eine seitenleiste verfrachten? so muss ich als dm dauernd die view wechseln

- Seite: `/studio/session/sess%3A1` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.run > div.run-head:nth-of-type(1) > div.tabs.small > button:nth-of-type(3)`
- Beschriftung: «Szenen · 0 von 7 besucht»
- Text: «Live-Notizen»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:642`
- Von michael, 2026-11-24 20:03
- Umsetzung: Live-Notizen sind beim Leiten eine eigene Seitenleiste rechts neben der Szene (mit Log-Übernahme und Logs), ein- und ausblendbar über «Live-Notizen» oben; kein Tab-Wechsel mehr.
### #84 Änderung: wäre schön wenn die spieler auch selbst session logs eintragen könnten. ps auch session lo
wäre schön wenn die spieler auch selbst session logs eintragen könnten. ps auch session logs sind nichts weiter als artikel mit einer speziellen kategorie speziefisch zugänglich in einer session. das gild übrigens auch aus der sicht des spielleiters

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.session-grid:nth-of-type(2) > div > section.session`
- Beschriftung: «Oneshot-Abend»
- Text: «Oneshot-Abend Fix Fr., 11. Dez., 18:30»
- Komponenten: StudioShell › Sessions
- Quelle: `web/pages/Sessions.tsx:86`
- Von michael, 2026-11-24 20:06
- Umsetzung: Session-Logs sind jetzt Artikel der Kampagne mit der Kategorie «Session-Log» und Bezug zur Session (bestehende Logs migriert). Spieler und Spielleitung schreiben ihre Logs jederzeit, nicht erst nach «gespielt», bearbeiten und löschen nur die eigenen. Die Spielleitung findet sie unter Plots, Szenen, Artikel › Session-Logs; in Sessions, Leiten und per MCP (add_session_log) wie bisher. Spieler sehen Spieler-Logs immer, den Log der Spielleitung nach der Session.
### #85 Änderung: schade dass der hintergrund nur bei dark mode so ein farbverlauf hat
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2)`
- Text: «Plots, Szenen, Artikel Wähle links einen Eintrag oder leg einen neuen an. Bearbeiten geht direkt in der Ansicht, Löschen lässt sich rückgäng»
- Komponenten: StudioShell › Plan › CrudList
- Quelle: `web/pages/Studio.tsx:353`
- Von michael, 2026-11-24 20:10
- Umsetzung: Der Hintergrund hat im Hellmodus jetzt denselben Farbverlauf wie im Dunkelmodus, kräftiger dosiert (violett in der Mitte, blau oben rechts, ein Hauch Pink unten links), damit er auf Weiss sichtbar ist.
### #86 Änderung: oberhalb von einordung hat es eine trennlinie, obwohl es weiter oben kein element mehr hat
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `article[data-id="doc:arc-01-die-eingesperrte-stadt/01-plot"] > div.doc-editor.doc-read:nth-of-type(1) > aside[aria-label="Metadaten"] > div.meta-sep:nth-of-type(1)`
- Text: «EINORDNUNG»
- Komponenten: Plan › CrudList › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:118`
- Von michael, 2026-11-24 20:14
- Umsetzung: Die erste Überschrift einer Seitenleiste hat keine Trennlinie mehr darüber.
### #87 Änderung: wenn dann gehört das ganz nach unten, die navigation haben wir ja auch im tree links
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `article[data-id="doc:arc-01-die-eingesperrte-stadt/01-plot"] > div.doc-editor.doc-read:nth-of-type(1) > aside[aria-label="Metadaten"] > div.meta-sep:nth-of-type(4)`
- Text: «UNTERARTIKEL · 8»
- Komponenten: Plan › CrudList › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:129`
- Von michael, 2026-11-24 20:15
- Umsetzung: Unterartikel stehen jetzt ganz unten in der Seitenleiste, nach Encountern und offenen Punkten.
### #88 Änderung: können wir da "neue scene" nicht mit autocompplete aber trotzdem type in  im feld lösen? w
können wir da "neue scene" nicht mit autocompplete aber trotzdem type in  im feld lösen? wir können es ja irgendwie mit einen grauen (neue scene) annotieren und bei enter legts diese scene an?

- Seite: `/studio/plan/docs?sel=doc%3Aarc-01-die-eingesperrte-stadt%2Fphase-01-greyford%2Fteil-01-die-strasse-nach-greyford` (Studio), 2514×1243, dark
- Element: `div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(3) > div.transitions > div.row:nth-of-type(3) > button.btn.tiny:nth-of-type(2)`
- Text: «Neue Szene als Folge»
- Komponenten: CrudList › EntityView › ItemEditor › TransitionsInput
- Quelle: `web/components/Editor.tsx:334`
- Von michael, 2026-11-24 20:21
- Umsetzung: Folgeszene ist ein Eingabefeld mit Autovervollständigung über die Szenen. Ein Name, den es noch nicht gibt, wird grau mit «neue Szene» markiert; Enter legt die leere Szene im selben Plot an und verknüpft sie. Der separate Knopf ist weg.
### #89 Änderung: diese dropdowns sehen wie die langweiligen standard drowpdowns aus, die sollten wir mit de
diese dropdowns sehen wie die langweiligen standard drowpdowns aus, die sollten wir mit dem design skill schöner machen (ich rede von allen dropdowns die noch so standard mässig sind)

- Seite: `/studio/plan/docs?sel=doc%3Aarc-01-die-eingesperrte-stadt%2Fphase-01-greyford%2Fteil-01-die-strasse-nach-greyford` (Studio), 2514×1243, dark
- Element: `div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(3) > div.transitions > div.transition-row:nth-of-type(2) > div.row:nth-of-type(2) > select[aria-label="Folgeszene 2"]`
- Beschriftung: «Folgeszene 2»
- Text: «Jorik holt sie ab Die Kaserne und die Gräfin Veyrick erklärt die Lage Edric Varne und die Schneise Schreie über dem Wasser Die Flussmäuse Be»
- Komponenten: CrudList › EntityView › ItemEditor › TransitionsInput
- Quelle: `web/components/Editor.tsx:321`
- Von michael, 2026-11-24 20:22
- Umsetzung: Eigene Dropdown-Komponente (web/components/Select.tsx) ersetzt alle 34 Standard-Dropdowns im Prototyp: im Stil der Felder, Popover mit Akzent-Rahmen, Häkchen beim gewählten Eintrag, Gruppen, Tastatur (↑/↓, Enter, Esc) und Filterfeld bei langen Listen; öffnet über allem, wird in Seitenleisten nicht abgeschnitten.
### #90 Änderung: wenn ich  von leiten zurück auf planen gehe sollte er immer noch das dokument offen haben 
wenn ich  von leiten zurück auf planen gehe sollte er immer noch das dokument offen haben dass ich vorher offen hatte

- Seite: `/studio/plan` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.seg.mode-seg:nth-of-type(2) > button:nth-of-type(2)`
- Text: «Leiten»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:93`
- Von michael, 2026-11-24 20:23
- Umsetzung: «Planen» kehrt zur zuletzt offenen Planungsseite zurück, inklusive des ausgewählten Dokuments bzw. der Session (pro Kampagne gemerkt).
### #91 Änderung: das ist ei8n bischen mikrig, so ein session log kann ein grosses dokument sein. so wie ich
das ist ei8n bischen mikrig, so ein session log kann ein grosses dokument sein. so wie ich die ansicht interpretiere sollte dies aber eher ein "session dashbaord sein" da brauchen wir evtl ein neues konzept, was meinst du?

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `main.studio-main > div.page.wide > div.session-grid:nth-of-type(2) > div > section.session > div.logs:nth-of-type(3) > div.log-entry:nth-of-type(2)`
- Beschriftung: «Oneshot-Abend»
- Text: «Spieler Michael Di., 24. Nov., 21:26 Test»
- Komponenten: StudioShell › Sessions › LogEntry
- Quelle: `web/pages/Sessions.tsx:36`
- Von michael, 2026-11-24 20:28
- Umsetzung: Umgesetzt wie in #103 beschrieben: Sessions haben eine Detailansicht. Logs sind Artikel, als Karten mit Anriss und in einer Seitenleiste; ein Log wird in voller Breite gelesen und mit dem grossen Editor geschrieben.
### #92 Änderung: mach mir doch auch noch ein beispiel wie ein spieler voten kann
- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.session-grid:nth-of-type(2) > div > section.session > div.when:nth-of-type(2)`
- Beschriftung: «Oneshot-Abend»
- Text: «Fr., 11. Dez., 18:30»
- Komponenten: StudioShell › Sessions
- Quelle: `web/pages/Sessions.tsx:88`
- Von michael, 2026-11-24 20:28
- Umsetzung: Neue Beispiel-Session «Oneshot, Teil 2» im Faerûn-Oneshot (Leitung Ivo, du spielst mit) mit laufender Terminumfrage: Kampagne wechseln, dann unter Sessions abstimmen oder einen Gegenvorschlag machen.
### #93 Änderung: diese legende braucht es nicht mehr order?
- Seite: `/studio/write` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.crud.write > div.crud-list:nth-of-type(1) > div.legend-list:nth-of-type(2)`
- Text: «Freigegeben Entwurf Platzhalter Veraltet»
- Komponenten: StudioShell › Write
- Quelle: `web/pages/Studio.tsx:568`
- Von michael, 2026-11-24 20:28
- Umsetzung: Legende entfernt; jeder Status-Punkt erklärt sich beim Hover, im Artikel steht der Status zusätzlich in der Seitenleiste.
### #94 Änderung: wir haben in der kampagne so schöne icons für die kategorien ausgseucht , auch diese dokum
wir haben in der kampagne so schöne icons für die kategorien ausgseucht , auch diese dokumente sind die gelichen artikel mit kategorein, teils die gleichen kategorien. dh wir können sie gleich darstellen. auch hier wöre es cool wenn wir sie sortieren und collapse/expanden können wie in der kamoagne.

+ auch diese dokumente können metadata haben, dh ich würde das gleiche sidepanel einführen. so behandeln wir tehoretsich alle douente gleich. nur der metdataen ihnalt kann sich pro kategorie untersdcheiden udn ob es in der kampagne ode rwelt ist

- Seite: `/studio/write?world=w%3Aelarion` (Studio), 2514×1243, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.crud.write > div.crud-list:nth-of-type(1) > ul > li:nth-of-type(1) > button.tree-item`
- Beschriftung: «Götter Elarions»
- Text: «Götter Elarions»
- Komponenten: StudioShell › Write
- Quelle: `web/pages/Studio.tsx:561`
- Von michael, 2026-11-24 20:32
- Umsetzung: Das Welt-Wiki nutzt dieselbe Liste wie die Kampagnen-Artikel: Kategorie-Icons, Filter-Chips, Baum mit Auf-/Zuklappen (einzeln und alle), Sortieren per Ziehen/Alt+↑/↓, Status-Punkt. Lese-Ansicht und Editor haben dieselbe Seitenleiste (Kategorie-Karte, Unterkategorie, Gehört zu, Status, offene Punkte, Unterartikel); nur die Metadaten unterscheiden sich.
### #95 Änderung: Worlds oder Welten?
- Seite: `/studio/write` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top > nav.studio-tabs > a:nth-of-type(3)`
- Text: «Worldbuilding»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:81`
- Von michael, 2026-11-24 20:38
- Umsetzung: «Welten»: der Bereich heisst jetzt wie «Kampagnen» auf Deutsch, auch in der Befehlsleiste («Gehe zu Welten»).
### #96 Änderung: den leseteil können wir etwas breiter machen
- Seite: `/studio/write` (Studio), 2514×1243, dark
- Element: `article[data-id="world:index"] > div.doc-editor.doc-read > div.doc-main > div.rich`
- Beschriftung: «Elarion»
- Text: «Übersicht Elarion ist eine Welt hoher Fantasy mit einer tiefen, weitgehend vergessenen Geschichte. Die bekannte Welt umfasst zwei grosse Kon»
- Komponenten: CrudList › EntityView › DocLinks › Rich
- Quelle: `web/components/Rich.tsx:158`
- Von michael, 2026-11-24 20:40
- Umsetzung: Die Lesespalte der Artikel ist breiter (860 statt 680 px), der Szenen-Graph darunter entsprechend.
### #97 Änderung: Kampagnen gehören nicht zu mitglieder.
- Seite: `/studio/world-members?world=w%3Aelarion` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.section-title:nth-of-type(2)`
- Beschriftung: «Mitglieder»
- Text: «KAMPAGNEN IN DIESER WELT»
- Komponenten: StudioShell › WorldMembers
- Quelle: `web/pages/Members.tsx:131`
- Von michael, 2026-11-24 20:42
- Umsetzung: Der Abschnitt «Kampagnen in dieser Welt» ist von der Mitglieder-Seite weg. Kampagnen erscheinen dort nur noch indirekt: ihre Spieler und Spielleitungen als Leser.
### #98 Änderung: eine welt kann public oder private sein, public welten können alle sehen, private welten. 
eine welt kann public oder private sein, public welten können alle sehen, private welten. nur mitglieder. Alle Kampagnen mithlieder von kampagnen dieser welt sind automatisch mitglieder der welt.

- Seite: `/studio/world-members?world=w%3Aelarion` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > button.btn.small`
- Text: «Welt bearbeiten»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:117`
- Von michael, 2026-11-24 20:44
- Umsetzung: Welten sind öffentlich (alle können lesen) oder privat (nur Mitglieder). Umschalten oben auf der Mitglieder-Seite (nur Owner/Admin). Wer in einer Kampagne dieser Welt spielt oder leitet, ist automatisch Leser. Private Welten sind für Nichtmitglieder nicht sichtbar.
### #99 Änderung: Es sollte  3 berechtigungsstufen geben:
Es sollte  3 berechtigungsstufen geben:
- owner/admin
- contributor
- reader

- Seite: `/studio/world-members?world=w%3Aelarion` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > section.panel.members:nth-of-type(2) > div.member:nth-of-type(2)`
- Text: «D Dana Contributor Zum Owner machen»
- Komponenten: StudioShell › WorldMembers
- Quelle: `web/pages/Members.tsx:119`
- Von michael, 2026-11-24 20:45
- Umsetzung: Drei Stufen: Owner/Admin (verwaltet Welt, Mitglieder, Sichtbarkeit), Contributor (schreibt), Leser (liest). Einladen mit Rolle, Rolle per Auswahl ändern, entfernen; Leser über Kampagnen lassen sich zum Contributor machen.
### #100 Änderung: evtl könnten wir im header auch ein bernachrichtuigungsglöckchen machen mit einem "notific
evtl könnten wir im header auch ein bernachrichtuigungsglöckchen machen mit einem "notification center"

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top`
- Text: «DM Studio Dashboard Kampagnen Welten Meine Charaktere Suchen oder Befehl… ⌘P M M Michael michael@example.org Profil Einstellungen ⌘, Helles »
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:79`
- Von michael, 2026-11-24 20:46
- Umsetzung: Glocke im Studio-Header und in der Seitenleiste der Web-App: Zähler für neue Benachrichtigungen, Popover mit allen Meldungen der eigenen Kampagnen (Umfragen, fixe Termine, Gegenvorschläge, Einladungen), «Alle gelesen». Ersetzt die Benachrichtigungsspalte der Sessions-Seite.
### #101 Änderung: die Liste scheint mir noch falsch sortiert. Aktuellste (die nöchste session) als erstes un
die Liste scheint mir noch falsch sortiert. Aktuellste (die nöchste session) als erstes und dann abfolgend sortiert, die die am weitesten in der zukunft ist , ist zuunterst

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide`
- Beschriftung: «Sessions»
- Text: «Faerûn-Oneshot Sessions Oneshot, Teil 2 Terminumfrage Termin Michael Jana Kim Fr., 8. Jan., 18:30 1 Zusagen Fr., 15. Jan., 18:30 2 Zusagen S»
- Komponenten: StudioShell › Sessions
- Quelle: `web/pages/Sessions.tsx:81`
- Von michael, 2026-11-24 20:47
- Umsetzung: Liste: «Kommend» mit der nächsten Session zuoberst und der am weitesten in der Zukunft zuunterst (Umfragen nach ihrem frühesten Vorschlag); Sessions ohne Termin danach.
### #102 Änderung: wir sollten auch vergangene session sehen, wie sonst können wir sonst können spieler für v
wir sollten auch vergangene session sehen, wie sonst können wir sonst können spieler für vergangene sessions logs eintragen?

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide`
- Beschriftung: «Sessions»
- Text: «Faerûn-Oneshot Sessions Oneshot, Teil 2 Terminumfrage Termin Michael Jana Kim Fr., 8. Jan., 18:30 1 Zusagen Fr., 15. Jan., 18:30 2 Zusagen S»
- Komponenten: StudioShell › Sessions
- Quelle: `web/pages/Sessions.tsx:81`
- Von michael, 2026-11-24 20:48
- Umsetzung: Vergangene Sessions stehen darunter unter «Vergangen» (neueste zuerst); auch dort lassen sich Logs lesen und schreiben.
### #103 Änderung: auch  so ist das suboptimal, was wenn man die session aufmachen kann und auch hier eine se
auch  so ist das suboptimal, was wenn man die session aufmachen kann und auch hier eine session detail view hat? das voting und die logs wären dann da drin. da könnte man auch mit einer sidebar arbeiten mit den log artikeln

- Seite: `/studio/sessions` (Studio), 2514×1243, dark
- Element: `main.studio-main > div.page.wide > div.session-grid:nth-of-type(2) > div > section.session:nth-of-type(1) > div.logs:nth-of-type(2) > div.log-entry:nth-of-type(2)`
- Beschriftung: «Oneshot, Teil 2»
- Text: «Spieler Michael Di., 24. Nov., 21:49 wewerewrewrewrwrwerewwerwerewr»
- Komponenten: StudioShell › Sessions › LogEntry
- Quelle: `web/pages/Sessions.tsx:36`
- Von michael, 2026-11-24 20:51
- Umsetzung: Eine Session öffnet sich als Detailansicht: Termin bzw. Abstimmung oben, Logs als Karten. Rechts eine Seitenleiste mit den Log-Artikeln der Session und «Eigenen Log schreiben»; ein Log wird in voller Breite gelesen, bearbeitet und gelöscht (nur der eigene).
### #104 Änderung: wenn ich hier ein werte block auswähle (draufklicke) übernimmt es ihn mir nicht
- Seite: `/studio/plan/npcs` (Studio), 2514×1243, dark
- Element: `div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(4) > div.sb-picker > div.adder > div.search-field > input[aria-label="Werteblock suchen"]`
- Beschriftung: «Werteblock suchen»
- Komponenten: CrudList › EntityView › ItemEditor › StatBlockPicker
- Quelle: `web/components/StatBlock.tsx:308`
- Von michael, 2026-11-24 21:07
- Umsetzung: Ursache: der Werteblock-Picker steckte in einem <label>; ein Klick auf einen Eintrag löste zusätzlich den ersten Knopf im Label aus («Werteblock entfernen»). Zusammengesetzte Felder stecken jetzt in neutralen Containern, die Auswahl bleibt.
### #105 Änderung: auch hier übernimmt es mir die auswahl nicht
- Seite: `/studio/plan/npcs` (Studio), 2514×1243, dark
- Element: `div.item-editor > div.doc-editor:nth-of-type(2) > aside.doc-meta.form > label:nth-of-type(6) > div.loot-input > div.suggest-input > input[aria-label="Beute hinzufügen"]`
- Beschriftung: «Beute hinzufügen»
- Komponenten: CrudList › EntityView › ItemEditor › LootInput
- Quelle: `web/components/Editor.tsx:92`
- Von michael, 2026-11-24 21:07
- Umsetzung: Gleiche Ursache wie #104 (Klick löste den Entfernen-Knopf eines Beute-Chips aus); behoben.
### #106 Änderung: die nscs sind noch nicht so angeordnet wie alle anderen dokmente zentral der haupt content
die nscs sind noch nicht so angeordnet wie alle anderen dokmente zentral der haupt content und rechts in der seitenleiste die metadataen

- Seite: `/studio/plan/npcs` (Studio), 2514×1243, dark
- Element: `article[data-id="npc:der-einäugige"] > div.npc > div.npc-grid > div:nth-of-type(1)`
- Beschriftung: «Der Einäugige»
- Text: «Ort Der Wald um Greyford Aussehen Grösser als die anderen Goblins. Das rechte Auge fehlt, darüber liegt eine alte Narbe Hintergrund Für die »
- Komponenten: Plan › CrudList › EntityView › Npc
- Quelle: `web/components/Entity.tsx:165`
- Von michael, 2026-11-24 21:09
- Umsetzung: NSCs sind wie alle Artikel aufgebaut: Text und Abschnitte (Aussehen, Hintergrund, Motivation, Beziehungen, Verbirgt, Gerüchte, Werteblock) in der Mitte, rechts die Seitenleiste mit NSC-Karte, Fraktion, Ort, Wertekasten, Beute und offenen Punkten.
### #107 Änderung: ich denke die sessions sind auch falsch sortiert. entweder automatisch nach datum oder sor
ich denke die sessions sind auch falsch sortiert. entweder automatisch nach datum oder sortierbar machen. evtl immer unten hinzufügen und selbst sortierbar machen ist besser als eine sich automatisch ändernde reihenfolge

- Seite: `/studio/plan` (Studio), 2514×1243, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > div.plan-body > div.crud > div.crud-list:nth-of-type(1)`
- Beschriftung: «Plan»
- Text: «Spielrhythmus ändern Im Monat: 1. Sonntag 14:00 Nächste freie Termine So., 6. Dez., 14:00 So., 3. Jan., 14:00 So., 7. Feb., 14:00 Neue Sessi»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:478`
- Von michael, 2026-11-24 21:17
- Umsetzung: Sessions in der Planung haben eine eigene, feste Reihenfolge: neue Sessions kommen ans Ende, umsortieren per Ziehen am Griff oder Alt+↑/↓. Nichts sortiert sich mehr von selbst um.
### #108 Änderung: ich möchte hoer sehen wer was abgestimmt hat
- Seite: `/studio/plan` (Studio), 2514×1243, dark
- Element: `main.studio-main > div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.session-edit > div.poll-setup:nth-of-type(3)`
- Beschriftung: «Plan»
- Text: «Terminumfrage läuft · 3 Vorschläge Die Gruppe stimmt in der Web-App ab So., 3. Jan., 14:00 1 ja 0 vielleicht 0 nein 4 offen Festlegen So., 7»
- Komponenten: StudioShell › Plan › SessionPlanner › PollOptions
- Quelle: `web/pages/Studio.tsx:426`
- Von michael, 2026-11-24 21:17
- Umsetzung: Bei jedem Terminvorschlag steht jetzt pro Spieler, was er abgestimmt hat (ja, vielleicht, nein, noch offen), dazu wer den Termin vorgeschlagen hat.
### #109 Änderung: der status der wir im "play" modus gesehen /gesetzthaben wird hier nicht reflektiert
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `div.plan-body > div.crud > div.crud-list:nth-of-type(1) > ul > li:nth-of-type(4) > button.tree-item > span.dot.tip:nth-of-type(4)`
- Beschriftung: «Der Wagen steckt fest»
- Komponenten: StudioShell › Plan › CrudList
- Quelle: `web/pages/Studio.tsx:374`
- Von michael, 2026-11-24 21:18
- Umsetzung: Die Artikelliste zeigt den Spielstand aus «Leiten»: grüner Punkt = in einer Session gespielt, blauer Punkt mit Ring = läuft gerade (Tooltip nennt die Session). Das frühere orange «bearbeitet» ist jetzt ein kleiner Stift, damit es nicht mit dem Status verwechselt wird.
### #110 Änderung: wenn ich hier in der sidebar den "gehört zu" link klicke navigiere ich aus der aktuelen pa
wenn ich hier in der sidebar den "gehört zu" link klicke navigiere ich aus der aktuelen page raus. ich fände es besser wenn  das einfach im seiten panel geöfnet werden würde. Das navigieren hinaus wird ja mit den "öffnen" button sehr explizit gemacht

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `a[data-ref="world:westmarch/aldrenor/timberlands"]`
- Beschriftung: «Greyford»
- Text: «Timberlands»
- Komponenten: StudioShell › Peek › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:125`
- Von michael, 2026-11-24 21:21
- Umsetzung: Links im Seitenpanel (Gehört zu, Unterartikel, Szenen, Fraktion, Ort …) öffnen ihr Ziel jetzt im Seitenpanel selbst; die aktuelle Seite bleibt. Wegnavigieren geht nur noch bewusst über «Öffnen» oder ⌘-Klick.
### #111 Änderung: artikel bearbeiten direkt in der welten ansicht, nicht hier im sidepanel. side panel in de
artikel bearbeiten direkt in der welten ansicht, nicht hier im sidepanel. side panel in dem fall direkt zu machen.

- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `article[data-id="world:westmarch/aldrenor/timberlands/greyford"] > header.entity-head > div.entity-actions:nth-of-type(2) > button.btn.small`
- Beschriftung: «Greyford»
- Text: «Bearbeiten»
- Komponenten: StudioShell › Peek › EntityView
- Quelle: `web/components/Entity.tsx:59`
- Von michael, 2026-11-24 21:30
- Umsetzung: «Bearbeiten» im Seitenpanel wechselt in die eigene Ansicht des Artikels und öffnet dort den Editor: Welt-Artikel im Welten-Wiki, Kampagnen-Artikel und NSCs in ihrer Liste. Das Seitenpanel schliesst sich dabei.
### #112 Änderung: navigation super, side panel kann zugemacht werden
- Seite: `/studio/plan/docs` (Studio), 2514×1243, dark
- Element: `article[data-id="world:westmarch/aldrenor/timberlands/greyford"] > header.entity-head > div.entity-actions:nth-of-type(2) > a.btn.small`
- Beschriftung: «Greyford»
- Text: «Öffnen»
- Komponenten: StudioShell › Peek › EntityView
- Quelle: `web/components/Entity.tsx:60`
- Von michael, 2026-11-24 21:30
- Umsetzung: «Öffnen» im Seitenpanel navigiert in die Ansicht des Artikels (Welt-Artikel ins Welten-Wiki) und schliesst das Seitenpanel.
### #113 Änderung: die notifications  sollten in die korrekte page verlinken
- Seite: `/studio` (Studio), 2514×1242, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > header.studio-top > div.notif-bell.down:nth-of-type(2) > button[aria-label="Benachrichtigungen, 5 neu"] > svg.lucide.lucide-bell`
- Komponenten: StudioShell › NotificationBell
- Quelle: `web/components/Notifications.tsx:48`
- Von michael, 2026-11-25 21:09
- Umsetzung: Jede Benachrichtigung trägt ihr Ziel (Session oder Mitglieder-Seite) und ist ein Link: Klick wechselt in die Kampagne der Meldung und öffnet die Session (?s=) im Planer bzw. auf der Sessions-Seite, je nach Oberfläche und Rolle. Ältere Meldungen finden ihre Session über den Titel.
### #114 Änderung: für was ist das pencil icon hier?
- Seite: `/studio/plan/docs` (Studio), 2514×1242, dark
- Element: `div.crud > div.crud-list:nth-of-type(1) > ul > li:nth-of-type(4) > button.tree-item > span[aria-label="Bearbeitet"] > svg.lucide.lucide-pencil`
- Beschriftung: «Intro»
- Komponenten: StudioShell › Plan › CrudList
- Quelle: `web/pages/Studio.tsx:387`
- Von michael, 2026-11-25 21:10
- Umsetzung: Der Stift markierte Einträge, die gegenüber dem importierten Abenteuer verändert wurden; bei eigenen Einträgen kam er bei jedem Speichern, also ohne Aussage. Entfernt. «Bearbeitet von …» steht weiterhin im Editor.
### #115 Änderung: es sollte auch möglich sein, eine kampagne ohne welt zu spielen
- Seite: `/studio/new/campaign` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.panel.step-panel:nth-of-type(2)`
- Beschriftung: «Wo spielt die Kampagne?»
- Text: «Wo spielt die Kampagne? Elarion Eigene Welt · 5 Kampagnen Faerûn Offizielles Setting · 1 Kampagnen Neue eigene Welt Du schreibst sie, mit Wi»
- Komponenten: StudioShell › NewCampaign
- Quelle: `web/pages/Create.tsx:143`
- Von michael, 2026-11-25 21:17
- Umsetzung: Beim Anlegen gibt es die Wahl «Ohne Welt»; die Kampagne hat dann keine Welt (Orte usw. als Kampagnen-Artikel). In «Kampagne bearbeiten» lässt sich die Welt später zuordnen oder entfernen. Anzeigen zeigen «Ohne Welt», MCP create_campaign nimmt worldId optional.
### #116 Änderung: wollen wir die boxen nicht immer vertikal zentrieren?
- Seite: `/studio/session/sess%3A2` (Studio), 2514×1242, dark
- Element: `div.run > div.run-grid.with-notes:nth-of-type(2) > section.run-main > div.next-bar:nth-of-type(2) > div.flow:nth-of-type(2) > div[aria-label="Jetzt"] > div.flow-item.now:nth-of-type(2)`
- Beschriftung: «Edric Varne und die Schneise»
- Text: «Edric Varne und die Schneise Szene»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:748`
- Von michael, 2026-11-25 21:19
- Umsetzung: Boxen im Ablauf (Kommt von, Jetzt, Wohin) zentrieren ihren Inhalt jetzt vertikal, auch die Folgeszenen-Knöpfe.
### #117 Änderung: hier müsste man auch die NSCs zuweisen können, nicht?
- Seite: `/studio/plan/docs` (Studio), 2514×1242, dark
- Element: `article[data-id="doc:arc-01-die-eingesperrte-stadt/phase-01-greyford/teil-01-"] > div.doc-editor.doc-read:nth-of-type(1) > aside[aria-label="Metadaten"]`
- Beschriftung: «Metadaten»
- Text: «EINORDNUNG Plot Handlungsstrang oder Quest, besteht aus Szenen Gehört zu Phase 1: Greyford ENCOUNTER Die Bache aus Der Wagen steckt fest 5. »
- Komponenten: Plan › CrudList › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:153`
- Von michael, 2026-11-25 21:21
- Umsetzung: Plots haben in der Seitenleiste einen Bereich «NSCs»: zuweisen per Auswahl, entfernen per x, verlinkt. Der Plot zeigt zusätzlich die NSCs seiner Szenen. Der NSC listet unter «Kommt vor in» seine Plots und Szenen.
### #118 Änderung: ich denke auch in den scenen sollte man die nscs zuweisen können
- Seite: `/studio/plan/docs` (Studio), 2514×1242, dark
- Element: `article[data-id="doc:der-erste-uberfall-cbxg"] > div.doc-editor.doc-read > aside[aria-label="Metadaten"]`
- Beschriftung: «Metadaten»
- Text: «EINORDNUNG Szene Was am Tisch passiert, mit möglichen Folgeszenen Gehört zu Die Strasse nach Greyford KOMMT VON Aus dem Wald, aus dem Regen »
- Komponenten: Plan › CrudList › EntityView › DocLinks
- Quelle: `web/components/Entity.tsx:153`
- Von michael, 2026-11-25 21:21
- Umsetzung: Szenen haben denselben Bereich «NSCs» wie Plots (siehe #117).
### #119 Änderung: wäre wohl eher Rundenträcker
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `div.plan-body > div.split > main.page > div > div.row:nth-of-type(1) > div.tabs.small > button:nth-of-type(2)`
- Text: «Initiative»
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:160`
- Von michael, 2026-11-25 21:23
- Umsetzung: Tab heisst jetzt «Rundentracker».
### #120 Änderung: zeige doch die gegner, nscs und charaktere schon an, einfach mit initiative 0
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `main.studio-main > div.plan > div.plan-body > div.split > main.page > div > div.empty:nth-of-type(5)`
- Text: «Initiative würfeln: Monster automatisch (W20 + Initiative-Bonus), gleiche Monster teilen sich einen Wurf und handeln zusammen. Spielercharak»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:253`
- Von michael, 2026-11-25 21:23
- Umsetzung: Der Rundentracker zeigt alle Beteiligten sofort mit Initiative 0 (Vorbereitung). Würfeln und «Kampf beginnen» sind getrennt, Werte lassen sich vorher eintragen.
### #121 Änderung: evtl mit option auch die spieler charaketere initiative zu würfeln
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `div.plan > div.plan-body > div.split > main.page > div > div.empty:nth-of-type(5) > button.btn.primary`
- Text: «Initiative würfeln»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:253`
- Von michael, 2026-11-25 21:24
- Umsetzung: Checkbox «Auch für Charaktere würfeln»: würfelt W20 + Initiative aus dem Charakterblatt.
### #122 Änderung: evtl sollte man ein monster auch rausnehmen können
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `div.plan > div.plan-body > div.split > main.page > div > div.tracker:nth-of-type(5) > div.combatant.side-enemy:nth-of-type(2)`
- Text: «Flussmaus 1 Bandit · AC 12 + Zustand / 11»
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:273`
- Von michael, 2026-11-25 21:25
- Umsetzung: Jede Zeile hat ein x «Aus dem Kampf nehmen»; «Wieder alle» holt sie zurück.
### #123 Änderung: tracke leben und zustände evtl im charakter blatt, so dass man so direkt beim nächsten enc
tracke leben und zustände evtl im charakter blatt, so dass man so direkt beim nächsten encounter die korrekten werte hat. man könnte aber ein button für reset oder kurze rast einbauen

- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `main.page > div > div.tracker:nth-of-type(5) > div.combatant.side-enemy:nth-of-type(2) > div.hp:nth-of-type(2) > div.hpbar > div`
- Komponenten: Plan › Encounters › Encounter › Tracker
- Quelle: `web/pages/Encounters.tsx:287`
- Von michael, 2026-11-25 21:26
- Umsetzung: TP und Zustände der Charaktere (Spieler und NSC-Charaktere) liest und schreibt der Tracker direkt im Charakterblatt; sie gelten bis zur Rast weiter. Unten Knöpfe «Kurze Rast» (ein Trefferwürfel pro verletztem Charakter) und «Lange Rast» (volle TP, Zustände weg). Monster behalten ihre Werte in der Begegnung.
### #124 Änderung: Wäre auf deutsch wohl Begegnungen
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-quest-brams-vorraete-0` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.plan > nav.subnav > a:nth-of-type(6)`
- Text: «Encounter»
- Komponenten: StudioShell › Plan
- Quelle: `web/pages/Studio.tsx:249`
- Von michael, 2026-11-25 21:33
- Umsetzung: Auf Deutsch überall «Begegnung(en)» statt Encounter (Navigation, Planer, Seitenleisten, Befehle, Texte).
### #125 Änderung: Tödlich
- Seite: `/studio/plan/encounters/enc%3Aarc-01-die-eingesperrte-stadt-phase-01-greyford-teil-01-die-strasse-nach-greyford-3` (Studio), 2514×1242, dark
- Element: `div.plan-body > div.split > main.page > div > div.diff:nth-of-type(3) > div.row:nth-of-type(2) > b.rating`
- Text: «Über Hoch»
- Komponenten: StudioShell › Plan › Encounters › Encounter
- Quelle: `web/pages/Encounters.tsx:180`
- Von michael, 2026-11-25 21:34
- Umsetzung: «Über Hoch» heisst jetzt «Tödlich» (englisch «Deadly»).
### #126 Änderung: ich möchte die spieler hier nicht auflisten
- Seite: `/studio/party` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.section-title:nth-of-type(3)`
- Beschriftung: «Charaktere»
- Text: «SPIELER»
- Komponenten: StudioShell › PartyCharacters
- Quelle: `web/pages/Party.tsx:135`
- Von michael, 2026-11-25 21:36
- Umsetzung: Die Spielerliste ist weg. Ihre Aktionen sitzen im Kopf: Spielleitung «Charakter eines Spielers holen…», Spieler «Eigenen Charakter holen». Hinweis auf Mitglieder nur, wenn es noch keine Spieler gibt.
### #127 Änderung: jeder der teil der kampagne ist sollte ein lsession log erfassen können
- Seite: `/sessions` (Web-App), 2514×1242, dark
- Element: `div.app:nth-of-type(2) > main.body > div.sessions-split > div.session-detail > main.session-main > section.session-logs-overview:nth-of-type(2) > div.section-title:nth-of-type(1)`
- Beschriftung: «Logs · 1»
- Text: «LOGS · 1»
- Komponenten: WebShell › Sessions › SessionDetail
- Quelle: `web/pages/Sessions.tsx:169`
- Von michael, 2026-11-25 21:44
- Umsetzung: Die Log-Übersicht einer Session hat jetzt im Kopf den Knopf «Log schreiben» (Spieler: «Eigenen Log schreiben») bzw. «Meinen Log öffnen», für alle Mitglieder der Kampagne. Der Server erlaubte das schon; der Knopf war nur in der Seitenleiste.
### #128 Änderung: in den welten verlinken wir eine spiel system artefakte
- Seite: `/worlds/elarion/wiki/cosmology/goetter` (Web-App), 2514×1242, dark
- Element: `a[data-ref="rule:LineAreaofEffect"]`
- Beschriftung: «Götter Elarions»
- Text: «Linien»
- Von michael, 2026-11-25 21:46
- Umsetzung: Texte von Welt-Artikeln (und die Welt-Beschreibung) verlinken automatisch nur noch andere Welt-Artikel, keine Regeln, Zauber, Monster oder Gegenstände eines Spielsystems.
### #129 Änderung: in der welten selektion kann ich direkt eine neue welt erstellen, hier bei den kampagnen g
in der welten selektion kann ich direkt eine neue welt erstellen, hier bei den kampagnen geht das nicht, sollten wi rhinzufügen

- Seite: `/studio/plan` (Studio), 2514×1242, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.studio-switcher:nth-of-type(1) > div.switcher > div.switcher-menu`
- Text: «ELARION Die Wiederkehr SL Zweite Runde SL deafd SL AAAA SL rr3r34r34r3 SL FAERÛN SETTING Faerûn-Oneshot Spieler»
- Komponenten: StudioShell › CampaignSwitcher
- Quelle: `web/components/Shell.tsx:61`
- Von michael, 2026-11-25 21:48
- Umsetzung: Der Kampagnen-Wechsler im Studio hat unten «Neue Kampagne», wie der Welten-Wechsler «Neue Welt». Kampagnen ohne Welt erscheinen dort in einer Gruppe «Ohne Welt».
### #130 Änderung: wenn ich von leiten weg navigiere und wieder hier hin komme, kommt genau die gleiche plot/
wenn ich von leiten weg navigiere und wieder hier hin komme, kommt genau die gleiche plot/scene wieder. Nur wenn ich ein plot/scene explizit starte ist da anderst

- Seite: `/studio/session` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.seg.mode-seg:nth-of-type(2) > button:nth-of-type(2)`
- Text: «Leiten»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:96`
- Von michael, 2026-11-25 22:06
- Umsetzung: «Leiten» ohne ausdrückliche Session öffnet jetzt die zuletzt geleitete Session der Kampagne (gemerkt im Browser), mit der auf dem Server gespeicherten aktuellen Szene. Nur ein ausdrücklicher Start (Link «Leiten» an einer Session oder die Session-Auswahl) wechselt.
### #131 Änderung: die scenen sollten wertikal zentriert sein
- Seite: `/studio/session` (Studio), 2514×1242, dark
- Element: `div.run > div.run-grid.with-notes:nth-of-type(2) > section.run-main > div.next-bar:nth-of-type(2) > div.flow:nth-of-type(2) > div[aria-label="Jetzt"] > div.flow-label:nth-of-type(1)`
- Beschriftung: «Edric Varne und die Schneise»
- Text: «JETZT»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:747`
- Von michael, 2026-11-25 22:07
- Umsetzung: Die Spalten im Ablauf (Woher, Jetzt, Wohin) zentrieren ihre Szenen vertikal in der Zeile; die Überschriften bleiben oben, die Pfeile in der Mitte.
### #132 Änderung: das kriegst du schöner hin, weltbestes design bitte
- Seite: `/studio/compendium/monster` (Studio), 2514×1242, dark
- Element: `article[data-id="monster:mr-fee"] > div.rich.statblock`
- Beschriftung: «Fee»
- Text: «Fee Kreatur 6TP 10STÄ 15GES 15WIL 0Rüstung Angriff W8 Silberrapier Besonderheiten kennt 1 Zauber Will Agenda der Feenkönigin umsetzen. Feena»
- Komponenten: StudioShell › Peek › EntityView › Rich
- Quelle: `web/components/Rich.tsx:162`
- Von michael, 2026-11-25 22:10
- Umsetzung: Mausritter-Werteblock neu gestaltet: Karte mit Akzent, Werte als Kacheln (TP hervorgehoben), Angriff/Besonderheiten/Will als Zeilen mit Label-Spalte, Zufallstabellen (W6 usw.) mit Würfelzahlen. Labels werden nicht mehr automatisch verlinkt. In hell und dunkel geprüft.
### #133 Änderung: den date picker kannst du auch schöner gestalten, modernstes design bitte
- Seite: `/studio/plan` (Studio), 2514×1242, dark
- Element: `div.plan > div.plan-body > div.crud > div.crud-detail:nth-of-type(2) > div.session-edit > div.row:nth-of-type(2) > input[aria-label="Termin"]`
- Beschriftung: «Termin»
- Komponenten: StudioShell › Plan › SessionPlanner
- Quelle: `web/pages/Studio.tsx:548`
- Von michael, 2026-11-25 22:18
- Umsetzung: Eigener Datums- und Zeitwähler (components/DateTimePicker.tsx) statt des nativen Felds: Monatskalender (Mo zuerst, heute markiert, Wochenende abgesetzt, Pfeiltasten), Zeit-Chips für typische Spielzeiten plus Eingabe, Heute/Entfernen/Fertig. Ersetzt alle datetime-local-Felder (Termin, Umfrage-Vorschläge, Gegenvorschlag).
### #134 Änderung: das musst du nicht extra schreiben, wir nehmen einfach gh extended markdown syntax, das so
das musst du nicht extra schreiben, wir nehmen einfach gh extended markdown syntax, das sollte hiermit gecoveret sein

- Seite: `/studio/plan/docs` (Studio), 2514×1242, dark
- Element: `div.crud-detail:nth-of-type(2) > div.item-editor > div.doc-editor:nth-of-type(2) > div.doc-main > div.md-editor > div.md-bar > span.muted.xs`
- Text: «Markdown · Aufgaben mit [ ] · Namen werden verlinkt»
- Komponenten: Plan › CrudList › ItemEditor › MdEditor
- Quelle: `web/components/Editor.tsx:50`
- Von michael, 2026-11-25 22:24
- Umsetzung: Hinweistext in der Editorleiste entfernt; es gilt GitHub-Markdown.
### #135 Änderung: ich hätte auch gerne die "bücher browsable", so ähnlich wie in dnd beyond. die dnd bücher 
ich hätte auch gerne die "bücher browsable", so ähnlich wie in dnd beyond. die dnd bücher haben bilder, etcs mit drin, wäre shön das alle drin zu haben. auch für das mausritter system

- Seite: `/studio/compendium/rule` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > div.studio-head > div.context-bar > div.seg.mode-seg:nth-of-type(2) > button:nth-of-type(4)`
- Text: «Kompendium»
- Komponenten: StudioShell
- Quelle: `web/pages/Studio.tsx:100`
- Von michael, 2026-11-26 07:53
- Umsetzung: Kompendium hat neu den Reiter «Bücher» (Web-App und Studio): Regal mit Umschlägen (Bücher des Kampagnen-Systems zuerst, dann «Andere Systeme»), Suche über alle Kapitel und Abschnitte, Inhaltsverzeichnis je Buch und ein Leser wie bei D&D Beyond: Kapitel und Abschnitte links, eine Seite pro Abschnitt mit Zurück/Weiter, Sprungmarken, Bilder aus dem Buch, Tabellen und Kästen. Spielerhandbuch DE/EN, Spielleiterhandbuch und Monsterhandbuch (nur EN vorhanden) aus dem DnDScrapper-Markdown, Mausritter aus data/mausritter. Zauber, Monster, Gegenstände und Regelbegriffe im Text sind Referenzen (Hover-Vorschau, Klick ins Seitenpanel), Querverweise springen im Buch. Mausritter hat keine Bilder, weil im Repo nur die Textzusammenfassung liegt.
### #136 Änderung: wir nehmen die eingestellte sprache vom user
- Seite: `/studio/compendium/books/phb-2024/feats` (Studio), 2514×1242, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.reader:nth-of-type(3) > aside.reader-nav > div.tabs.small`
- Text: «DE EN»
- Komponenten: StudioShell › Compendium › Books › Reader
- Quelle: `web/pages/Books.tsx:175`
- Von dana, 2026-11-26 08:36
- Umsetzung: Der Leser nimmt die eingestellte Sprache des Benutzers, der DE/EN-Umschalter ist weg. Gibt es ein Buch nur auf Englisch (DMG, MM), steht «Nur auf Englisch vorhanden» unter dem Titel.
### #137 Änderung: wär cool wenn wir hier ieder auf die bücher der kompendium zurück kommen
- Seite: `/studio/compendium/books/phb-2024/feats` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide`
- Beschriftung: «Compendium»
- Text: «Die Wiederkehr Compendium D&D 5.5e (2024) · EN/DE Spells Monsters Items Rules Bücher Regal Player's Handbook DE EN Willkommen, Abenteurer! D»
- Komponenten: StudioShell › Compendium
- Quelle: `web/pages/Compendium.tsx:76`
- Von dana, 2026-11-26 08:45
- Umsetzung: Zurück zu den Quellen: Jedes Buch merkt sich die zuletzt gelesene Seite, und ein Klick auf «Quellen» und das Buch führt wieder genau dorthin. Zusätzlich haben Zauber, Monster, Gegenstände und Regeln im Kompendium (Seitenpanel und Seite) den Knopf «Im Buch», der die Stelle im Buch öffnet und kurz hervorhebt.
### #138 Änderung: die bücher der anderen systeme sollen nur im jeweiligen system angezeigt werden dh mausrit
die bücher der anderen systeme sollen nur im jeweiligen system angezeigt werden dh mausritte rnur in kampagnen die das mausritter system haben, dnd nur in dnd kampagnen

- Seite: `/studio/compendium/books` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > section.shelf:nth-of-type(2) > h3.section-title`
- Beschriftung: «Andere Systeme»
- Text: «ANDERE SYSTEME»
- Komponenten: Compendium › Books › Shelf › Row
- Quelle: `web/pages/Books.tsx:89`
- Von dana, 2026-11-26 08:48
- Umsetzung: Unter «Quellen» erscheinen nur noch die Bücher des Kampagnen-Systems (D&D-Bücher in D&D-Kampagnen, Mausritter nur in Mausritter-Kampagnen), auch in der Suche.
### #139 Änderung: können wir da index skippen und direkt das buch anzeigen?
- Seite: `/studio/compendium/books/mausritter` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.book-toc:nth-of-type(3)`
- Beschriftung: «Compendium»
- Text: «Regal Mausritter Mausritter · Regelbuch (deutsche Ausgabe, eigene Zusammenfassung) Einführung Charaktererschaffung Inventar und Ausrüstung R»
- Komponenten: StudioShell › Compendium › Books › BookToc
- Quelle: `web/pages/Books.tsx:116`
- Von dana, 2026-11-26 08:49
- Umsetzung: Die Inhaltsverzeichnis-Seite entfällt: Ein Buch öffnet direkt beim ersten Kapitel bzw. an der zuletzt gelesenen Stelle, die Kapitel stehen links. Hat ein System nur ein Buch (Mausritter), öffnet «Quellen» direkt das Buch.
### #140 Änderung: Evtl "Quellen" anstelle Bücher?
- Seite: `/studio/compendium/books` (Studio), 2514×1242, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.tabs:nth-of-type(2) > button:nth-of-type(5)`
- Beschriftung: «Compendium»
- Text: «Bücher»
- Komponenten: StudioShell › Compendium
- Quelle: `web/pages/Compendium.tsx:80`
- Von dana, 2026-11-26 08:51
- Umsetzung: Der Reiter heisst jetzt «Quellen», ebenso Suche und Rücklink («Alle Quellen»).
### #141 Änderung: das buch sollte schon angezeigt werden, nicht einfach so direkt unter quellen
- Seite: `/studio/compendium/books/mausritter/README?p=-1` (Studio), 2514×1242, dark
- Element: `div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.reader:nth-of-type(3) > aside.reader-nav > span.reader-book:nth-of-type(1)`
- Text: «Mausritter»
- Komponenten: StudioShell › Compendium › Books › Reader
- Quelle: `web/pages/Books.tsx:166`
- Von dana, 2026-11-26 11:57
- Umsetzung: «Quellen» zeigt jetzt immer das Regal mit dem Buch, auch wenn das System nur eines hat (Mausritter); erst ein Klick aufs Buch öffnet es (an der zuletzt gelesenen Stelle). Im Leser führt «Alle Quellen» immer zurück zum Regal.
### #142 Änderung: Nächste
- Seite: `/studio/session` (Studio), 2514×1242, dark
- Element: `#run-panel > div.next-bar:nth-of-type(2) > div.flow:nth-of-type(2) > div[aria-label="Wohin"] > div.flow-label`
- Beschriftung: «Edric Varne und die Schneise»
- Text: «WOHIN»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:791`
- Von michael, 2026-11-26 14:44
- Umsetzung: Spalte heisst jetzt «Nächste».
### #143 Änderung: Vorherige
- Seite: `/studio/session` (Studio), 2514×1242, dark
- Element: `#run-panel > div.next-bar:nth-of-type(2) > div.flow:nth-of-type(2) > div[aria-label="Woher"] > div.flow-label:nth-of-type(1)`
- Beschriftung: «Edric Varne und die Schneise»
- Text: «WOHER»
- Komponenten: StudioShell › RunSession
- Quelle: `web/pages/Studio.tsx:768`
- Von michael, 2026-11-26 14:44
- Umsetzung: Spalte heisst jetzt «Vorherige».
### #144 Änderung: wenn ich über meine charaketere den charakter estelle siollte ich auf meine charaktere lan
wenn ich über meine charaketere den charakter estelle siollte ich auf meine charaktere landen, wenn ich abe aus einer kampagne heraus unter dem charakter tab den charakter erstelle sollte ich auch wieder dort zurück geführt werden

- Seite: `/studio/characters/char%3Amwxxoecxz19/build?step=4` (Studio), 2514×1240, dark
- Element: `div.studio:nth-of-type(2) > main.studio-main > div.page.create > div.panel.step-panel:nth-of-type(3) > div:nth-of-type(1) > div.row:nth-of-type(3) > button.btn.primary`
- Beschriftung: «Übersicht»
- Text: «Maus fertigstellen»
- Komponenten: StudioShell › CharacterBuilder › MausBuilder
- Quelle: `web/systems/mausritter/Character.tsx:83`
- Von michael, 2026-11-26 19:19
- Umsetzung: Die Erstellung merkt sich, woher sie gestartet wurde (?back=): aus «Meine Charaktere» führt «fertigstellen» zurück zu Meine Charaktere, aus dem Charaktere-Tab einer Kampagne zurück dorthin (D&D und Mausritter). NSC-Charakterbögen öffnen weiterhin ihren Bogen.
### #145 Änderung: Die buttons sind nicht wirklich schön aligned
- Seite: `/studio/party` (Studio), 2514×1240, dark
- Element: `#root > div.root.surface-studio:nth-of-type(1) > div.studio:nth-of-type(2) > main.studio-main > div.page.wide > div.page-head:nth-of-type(1)`
- Beschriftung: «Charaktere»
- Text: «Milchraub Charaktere Mausritter Neuer Charakter Charakter eines Spielers holen…»
- Komponenten: StudioShell › PartyCharacters
- Quelle: `web/pages/Party.tsx:104`
- Von michael, 2026-11-26 19:26
- Umsetzung: Die Aktionen im Kopf (System-Badge, «Neuer Charakter», «Charakter eines Spielers holen») stehen jetzt in einer Zeile mit gleicher Höhe (34px) und mittig ausgerichtet (neue Klasse .head-actions).
