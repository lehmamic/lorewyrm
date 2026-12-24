# Brainstorming

## Input 2026-11-20

- I am missing a tool that supports me in preparing and running my D&D campaigns and sessions.
- I have a world description for the world "Elarion". It should be integrated into Elarion campaigns. The world articles could later also live directly in the DM Tool.
  Today the world description lives in the repo `elarion` (world wiki as an Astro site, plus campaign material for D&D 5e / Daggerheart).
- If articles are written in the tool: an editor with blocks (Block Notes) or simple Markdown. Markdown seems rather too simple.
- Automatic linking of articles: if there is an article about "Trafalgar", for example, and Trafalgar is mentioned in another article, the reading mode automatically creates a link to it.
- See storylines displayed graphically.
- Support different rule systems, primarily D&D 5.5e.
- Fully bilingual: English and German.
- The D&D books are already available translated (EN/DE) in the repo `dnd-books` (DnD Scrapper, `~/Data/Repositories/DnDScrapper`).

## Input 2026-11-23

- Manage plot, NPCs etc. in a graphical overview. Individual steps possibly as Markdown or Block Notes (Markdown would almost be cooler).
- Be able to browse, search and link all references, e.g. monster stats, items, spells, feats, backgrounds.
- I find a tool like Magpie (for code development) cool. Something like that as support for session preparation would be exciting. Or rather a web app that all participants have access to (references, session management, worldbuilding, session logs)?
- Support images and maps.
- Session management: plan sessions, manage groups, invite players (invite).
- Possibly a connection to WhatsApp groups, e.g. for notifications from the tool.
- Help with scheduling: e.g. 3 sessions, each with several date proposals. Players can vote or make counter-proposals.
- Set up recurring dates, e.g. "first Sunday of the month" or "every Wednesday".
- Complete character creation workflow and character sheet, including level-up.
- Print output: character sheet, spell cards and monster cards, each translated (EN/DE).
- AI agent (e.g. via Claude Code sessions): ask questions and get them answered directly. Also in the character creation workflow, which can also be led entirely by the agent.
- NPC templates with name, motivation, background, loot, relationships and locations.
  - NPCs have stat blocks: all standard stat blocks can be assigned, custom stat blocks can be created.
  - Relationships and locations displayed graphically, possibly with drill-down.
  - During a session everything must be easy, intuitive and quick to find, navigate and access.
- Encounter manager with difficulty calculation.
  - Generic monsters can be planned (e.g. goblin warrior), but also unique enemies like "One-Eye", who references the goblin boss's stat block.
  - Integrated with an initiative tracker.
  - NPCs and friendly characters included.
  - Loot can be set per encounter.
  - Encounters integrated into the graphical drill-down overview (campaign → session → plot).
- Link everywhere (texts, character workflow, character sheet etc.): if e.g. a spell or item is mentioned, it is linked. A popup shows a short version if the whole entry does not fit.
- Login via Keycloak.
- Agent support when writing. Previous experience: texts sounded strongly like an LLM. Goal: they should sound as if written by a professional author.

## Input 2026-11-23 (after the first prototype)

- Look: modern instead of RPG-style. Modern apps also work with colour gradients.
- A world can have several campaigns. Each campaign has its own group.
- A campaign or session can also take place in a world for which there is no world description of its own, e.g. Faerûn.
- How do I create a world and a campaign? With an overview etc.
- The prototype mixes two axes: WebApp vs. agent app and preparation mode vs. play mode.
- In the agent app everything is possible: read everything, edit etc., with full agent support, e.g. Claude Code (like Magpie).
- The WebApp can also have an assistant, but it is probably restricted, e.g. via Gemini.
- The WebApp is then possibly less about accompanying the game.
- The agent app has tabs like Magpie (Dashboard, Desk, Focus), but with planning, worldwriting or similar and "run a session".
- In the prototype, creating and editing is only possible via the assistant. Everything should also be possible manually, full CRUD.
- A game master can also be a player in another campaign.
- Players can write session logs.
- A world can have several contributors.
- In the local app you should be able to work with the local Claude Code, OpenAI Codex or Gemini, like in Magpie (reference: repo `Dg.AgentWorkspace`).
- A single session may well take place in another world. The question is how much we model this. Example: in the Elarion campaign the heroes might come to Faerûn, e.g. with the circus.
- Possibly make the session app (agent app) also for players, e.g. create a character etc. Then we don't have the session problem in the WebApp.
- The "Logged in as" ("Angemeldet als") can be made nicer, following the standard, with a profile and a settings screen.
- The agent can be defined in these settings.
- The app has a Command+P interface, similar to VS Code or Magpie.

## Input 2026-11-23 (review comments in the prototype)

- The account is defined by logging out/logging in, a "Switch account" is not needed.
- The settings (campaign worlds) are system-dependent. Do not restrict the system to D&D 5.5e, e.g. Shadowrun or Daggerheart are also planned. To start, we focus on D&D 5.5e. Don't forget the new settings.
- The colour of a world (or campaign) should later also be changeable/editable.
- A cover image should also be possible.
- Planning, worldwriting and running a session still look cluttered, aimless and disconnected at the top. Basically we are in a campaign (also for one-shots) and plan it or run a session in it, or we are in worldbuilding.
- The campaign selection should be somewhat set apart; it is not on the same level as the other tabs, but rather a sub-selection.
- A world can theoretically apply to several rule systems. The system belongs rather at the level of campaign creation.
- For official settings the system choice is useful, because settings are often tied to a rule set. There it acts more as a filter.
- I like the workflow approach when creating (steps).
- When creating a campaign with a new world or official setting, take over world creation 1:1, it is the same thing after all.
- Play rhythm: can also be several times a week or several times a month.
- In a monthly rhythm there can also be several days in the same week.
- The dates can take place at different times.
- Idea: the app has an MCP, so that the agent can control the app directly.
- Requirement: the books are a licensed product. They may only be visible to participants of campaigns for which I have unlocked them. Everyone else only has access to the content defined by the SRD.
- The compendium is just as important in the agent app, if not even more so.
- NPCs: locations should be selectable from the campaign documents and from the world, loot from the items in the compendium.
- What do the session status "Idea" ("Idee") and the coloured status dots mean? You have to be able to understand or learn that.
- Set the number of date proposals for a poll yourself (default 3).
- (Applies to the app:) Member management is missing for worlds and campaigns.
- Character creation is missing. Like the players, I want a complete, working D&D character creation workflow and editor.
- I also want to be able to create characters for players and assign them to them.
- A player can have several characters (they can die, after all).
- For certain NPCs it may make sense to be able to create characters as well.

## Input 2026-11-24 (review comments in the prototype)

- If anything, all texts that are more than a single line should be Markdown. This applies throughout the whole system.
- NPCs should, like all other "articles", have a main content, plus their specific fields.
- NPC loot: there can be several things, and here too the data should be shown on mouse hover.
- NPCs with a character sheet do not belong in member management, NPCs have nothing to do with players.
- In the prototype characters are global, but globally there is no defined system. Therefore rather in the campaign. Tricky: how do you make it possible, e.g., to keep playing characters in a new campaign?
- Reference for the character sheet: screenshot of a character in D&D Beyond (dwarf paladin 1 in the Elarion campaign). Header with level and XP, short and long rest, heroic inspiration, HP with heal/damage, passive values and senses, proficiencies and training, defences and conditions, tabs actions, spells, inventory, features, background, notes.
- Where do I enter the dates for a date poll?
- We entered a rhythm for the sessions. How is it reflected in session planning?
- Do we really need the document type "Part"? Can't we shorten that to "Plot"? A plot can consist of several scenes. Quests are simply plots too.
- Per encounter I would have to define which players take part. Only from that can the difficulty be calculated.
- For the difficulty, use the standard encounter logic from the DMG 2024.
- As of now you can only add standard monsters or stat blocks. It must be possible to enter custom stat blocks, so that you can use them in the encounter, but also for the NPCs.
- The campaign selection in the context bar is not yet aligned the same way and the same size as the navigation.
- Proposal: everything that is a "document" (e.g. NPCs, plots, locations) gets a two-column layout in the editor. On the left a large content field, on the right the additional metadata such as location, stat block etc.

## Input 2026-11-24 (further review comments)

- I can't create a plot, the create button is always disabled.
- I would not do the campaign assignment in character creation. If we have global characters, the assignment belongs in the campaigns.
- Global characters always belong to the logged-in user. If the game master creates or assigns characters for another user, they sit under the campaign. This may require a separate navigation item "Characters" in the campaign.
- If we have global characters, the system must be set during character creation.
- The compendium is also rule-system-specific. At the global level there is no system, so the compendium belongs at the campaign level.
- In the document editor: the metadata block should start at the same height as the main field, the layout looks distorted. No separate scrollbar for the block; if anything, the whole editor scrolls.
- Stat block: enter skills as rows, each row with two fields (skill and value)?
- Stat block: in reading mode show only the stat block (as with the NPCs), editing opens the input fields?
- Loot in the encounter: no browser popup, but a nice design. With search in the items, but also free text. Dice values should be recognised, e.g. 1W6 or in English 1D6.
- What do the coloured status dots mean? Explain them on mouseover instead of with a legend.
- For UX and design work always use the skill ui-ux-pro-max (recorded in the project's AGENTS.md).

## Input 2026-11-24 (review comments, third round)

- The character builder does not need to mention that the assignment happens in the campaign.
- There should actually be an article type for an NPC's faction. The Elarion wiki already has this. Articles should be possible in worldbuilding, but also in campaigns. We can take over the article categories from Elarion.
- The location of an NPC should also be an article lookup. Ultimately we want to display all of this graphically with drill-down.
- Initiative does not quite match the D&D rules: monsters of the same type have the same initiative.
- Stat block: why do we need two tiles nested inside each other?
- Magpie has a nice gradient in the background (large, soft violet light on a dark background). Something similar would also be nice for the DM Tool.

## Input 2026-11-24 (players in the agent app)

- Players can also open a campaign in which they only play in the agent app. There they may only do what players are allowed to do, and only see what they are allowed to see.

## Input 2026-11-24 (articles as the basic structure, running a session)

- Articles have a category (see the Elarion repo) and are hierarchical: an article can have a parent. Plot, location, note etc. are all articles, also in the campaign. We want to keep this basic structure. In the campaign, however, a plot can get special treatment.
- When I run a session, I want to navigate from part to part at the push of a button. Presumably a part is a scene?

## Input 2026-11-24 (scenes as a tree)

- When playing I can't always just move on with "Next" ("Weiter"). Maybe I have improvised a part and then have to skip a scene or go back.
- It is more a tree than a list: depending on the players' choices, there are several possibilities for which scene comes next.
- It would be super cool to see this graphically as well.

## Input 2026-11-24 (implementing the scene graph)

- "Yes, go ahead, we can always correct it": implement the article structure, scene graph and running with transitions.

## Input 2026-11-24 (Part 1 as scenes)

- "Quickly rebuild the road to Greyford for me with plot and scenes": Phase 1, Part 1 as a scene graph with branches (stream, prisoner, forest, abandon Fenn, ride along or confront).
- Noticed along the way: a longer plot (18 scenes) becomes unreadably small with "fit everything". The graph now stays readably large and is panned.

## Input 2026-11-24 (running without a graph)

- The graph on the left is too cluttered while playing. The block "What happens next?" ("Wie geht es weiter?") is interesting, namely like this: on the left all possible entry scenes (the path taken marked, the others as if disabled), in the middle the current step, on the right all possible next steps. "Step back" ("Schritt zurück") and the selection below it stay.

## Input 2026-11-24 (order)

- Be able to sort plots, their children etc., i.e. change the order.

## Input 2026-11-24 (road to Greyford, coarser)

- The road to Greyford was split up too finely. Roughly these scenes: Intro, The wagon is stuck, The first ambush, The hour after, The second ambush, Escape behind the walls, Arrived.
- More realistic structure: Arc 1 → Phase 1 → The road to Greyford.
- Plots contain only a summary of what it is about. The details are in the scenes, which you see while playing.
- The game master does not play with the prototype, but uses it to think through the structure "real life".

## Input 2026-11-24 (quests as plots)

- Make a separate plot for each quest: summary in the plot, details in scenes.

## Input 2026-11-24 (reading view like the editor)

- Design the reading view of the scenes like the editing view: metadata such as "What happens next?" ("Wie geht es weiter?") and encounters in the right sidebar.

## Input 2026-11-25 (Mausritter as a second system)

- "We have the rulebook for Mausritter as Markdown. I now want to bring Mausritter into the prototype as an additional system. Note: I can select Mausritter as the system for a new campaign. All pages in a Mausritter campaign that are system-dependent show the Mausritter version of the page. The logic should also be adapted. Affected are: the entire compendium, character sheets and character creation, monsters, stat blocks, encounter difficulty calculation and initiative. In the real application this (data structure etc.) should probably be generic; in the prototype I give you a free hand."
- "You also have the photos, to see what e.g. a character sheet looks like."

## Requirements

- **Licence of the books:** The content from the books (Player's Handbook, Monster Manual, Dungeon Master's Guide 2024, incl. translations) is a licensed product. Full text, stat blocks and short versions of this content are only visible to those who are participants (game master or player) of a campaign for which the licence holder has unlocked the books. Everyone else only sees the content of the SRD 5.2.1 (CC-BY-4.0).
  - The unlock applies per campaign and takes effect in the context of that campaign. Anyone unlocked in campaign A and not in campaign B only sees the SRD in B.
  - Applies everywhere content appears: compendium, search and command bar, auto-linking and short version on hover, NPC stat blocks, encounters, print, WebApp assistant and both MCP servers or agents.
  - Entries that are not unlocked are not just hidden, but are not delivered by the server at all. A reference to a book entry then shows at most the name with the note "only in the book".
  - Feasibility: the SRD 5.2.1 is available in `dnd-books` as PDF and text (EN and DE). This makes it possible to mark every compendium entry as "SRD" or "book".
  - Licence holder (decided 2026-12-18): the user to whom an administrator has assigned the book. There is no marketplace and no purchase in the app.
  - Proof (decided 2026-12-18): the assignment replaces both a checkbox per campaign and a proof of purchase. Emails are not verified, so the administrator checks who it is before assigning.
  - Assignment and unlock apply per book. A game master unlocks only their own books, and an unlock counts only while they hold the book and are game master of the campaign ([ADR-008](14-decision-log/adr-008-book-licenses-per-user-and-campaign.md)).

- **Markdown everywhere:** Every text field that has more than one line is Markdown, with preview and automatic linking (NPC fields, logs, live notes, pitch, descriptions, character details, stat block sections). Single-line fields stay text.

- **Articles as the basic structure:** All texts in world and campaign are articles with a category (list from Elarion) and an optional parent. Plot, scene, location and note are categories, not types of their own. The campaign additionally knows the category scene. In the campaign the plot gets its own view (ordered scenes, status).
- **Running a session scene by scene:** Scenes form a graph, not a list: a scene has transitions to possible follow-up scenes, each with a short condition ("if they follow the messenger"). In Run mode the current scene shows its transitions as buttons. Jumping to any scene, going back and skipping are possible at any time. What was improvised can be recorded as a free section.
- **Scene graph:** The scenes of a plot or a session are visible graphically (nodes and arrows). While running, the graph marks the current scene, the path played so far and open paths.

## Goal

## Ideas

- Hybrid instead of either-or: web app as a shared base (references, world, session logs). Within it a DM area for preparation with AI support in the style of Magpie. Players only see what the DM releases.
- Data model: world → campaigns → group, sessions, encounters, NPCs. The campaign is the working context: sessions, encounters, plot and group belong to it, the world is shared.
- Two kinds of worlds: own world (with wiki, e.g. Elarion) and official setting (e.g. Faerûn, Eberron) as a mere frame without its own description, at most with notes and a source reference.
- Campaign types: campaign (several arcs) and one-shot.
- Creation as a guided flow in steps (confirmed): choose a world or create a new one → basic data (name, pitch, rule system, starting level) → invite group → rhythm (recurring date). Afterwards a campaign overview with "Next steps" as onboarding. Alternatively create it in conversation with the AI assistant.
  - A new world in the campaign flow is created with exactly the same form as via "New world" ("Neue Welt") (one building block, two entry points).
  - No preview card next to the form; you see the result afterwards on the overview.
  - Session lifecycle: **Draft** (without a date, content is already being planned) → **Date poll** → **Scheduled** (date fixed) → **Played**. Each status has a colour and an explanation (legend, tooltip), so that the coloured dots can be learned.
  - Date poll: number of proposals free (default 3), prefilled from the recurring date, individual dates changeable, add your own.
  - Rhythm as a list of dates: each date has a weekday and time, in a monthly rhythm additionally the weeks (1st–4th, last). This way "every Tuesday 19:00 and Saturday 14:00" works just as well as "in the 1st week Friday 19:00 and Saturday 14:00". Alongside that, "by arrangement".
- Campaign switcher in the sidebar, grouped by world.
- Two interfaces with clear roles (replaces the hybrid idea above):
  - **Agent app** = the DM's tool. Full access (read, edit, create), agent at the level of Claude Code, local like Magpie. Modes as tabs: Dashboard (all campaigns, next sessions, open preparation), Planning (board per session/arc with tasks, agents work in parallel), Worldwriting (one article/NPC/document in focus, agent alongside), Run session (scenes, initiative, look-up, live notes that become the session log).
  - **WebApp** = the window for the group. Dates and polls, compendium, released world articles, session logs, character sheets. Restricted assistant (e.g. Gemini): answers rules and world questions from released content, edits nothing and sees no DM secrets.
- Manual first, agent as accelerator: every entity (world, campaign, arc/phase, session, NPC, location, quest, encounter, world article, character) can be created, read, edited and deleted without an agent. The agent uses the same operations (via the MCP server) and can do nothing the interface cannot also do. This way the tool stays fully usable without an agent, and whatever the agent creates can be reworked by hand.
  - Editing directly in the view (inline), deleting with undo instead of a confirmation dialog.
  - Applies to both interfaces within their permissions: in the agent app everything; in the WebApp what players are allowed to do (own character, votes, own notes).
- Agents like in Magpie: one adapter per agent CLI (Claude Code, OpenAI Codex, Gemini CLI), installed locally and with the user's own login or subscription. Each adapter knows how to start, resume and pass along the DM Tool's MCP server. Magpie runs the sessions as real terminal sessions in tmux (they survive a restart and can also be resumed from outside) and uses headless `claude -p` only for small background jobs. That fits here too: working sessions in the terminal, small jobs (log draft, summary, style check) headless.
- Roles are tied to the campaign or world, not to the account. One account, several roles:
  - Campaign: game master (possibly several, co-DM) or player. Whoever runs campaign A can play in campaign B and there sees only what players see.
  - World: owner and contributors. Contributors co-write the wiki; the secrets of a campaign stay with its game master.
  - The interface depends on the role in the current context: as a player the WebApp, as a game master or contributor additionally the agent app.
- Session logs with several authors: the game master writes their log (what actually happened, incl. secrets), players write their own entries (diary from the character's point of view, summary, notes). Each person edits and deletes only their own entries.
- The DM's play mode thus exists only in the agent app. During play, players use the WebApp at most for their own character (sheet, spell cards, own HP). See further below: possibly that moves to the agent app too.
- Agent app areas: Dashboard · Campaigns · Worldbuilding · **Compendium**. The compendium belongs there on an equal footing; you need it constantly when preparing and at the table.
- Linking instead of free text where there is a source: fields such as an NPC's location, loot or stat block offer suggestions from campaign documents, world and compendium; free text remains possible. Selected entries are linked.
- Member management in the app, per context:
  - Campaign: game master (also several, co-GM) and players; invite (name or email), change role, remove, invitation open/accepted. For each player you see their characters in this campaign.
  - World: owner, contributors (co-write), possibly readers; invite, remove, transfer owner.
  - Reachable as a separate mode in the context bar (campaign: Plan · Run · Members; world: Wiki · Members).
- Characters as a concept of their own, created independently of the campaign and assigned to it:
  - A character belongs to a player (or the game master, e.g. pre-made characters for one-shots) and is assigned to a campaign. A player can have several characters, usually one active per campaign; status active, dead, retired, draft. Dead characters are kept with their history.
  - The game master can create characters for players and assign them; the player then sees and edits them themselves.
  - Important NPCs can have a full character sheet instead of a monster stat block (e.g. a rival who levels up with the group).
  - Creation workflow following the Player's Handbook 2024, guided in steps: class → origin (background with ability score increase and origin feat, species) → ability scores (standard array, point buy or rolling) → skills → equipment (A/B or gold) → spells → details (name, alignment, appearance, backstory) → overview. Each step explains the options with texts from the book (observe the licence) and calculates live (HP, AC, saving throws, skills, spell save DC).
  - Character sheet as an editor: all values calculated, manually overridable; guided level-up (HP, new class features, subclass from level 3, ability score increase/feat, new spells); play values during play (current HP, temporary HP, hit dice, spell slots, conditions). Decision 2026-12-18: when a book is lost, the character stays playable with its last calculated values ([ADR-022](14-decision-log/adr-022-play-values-and-stored-calculation.md)).
  - The agent can also lead the workflow in conversation.
- Two MCP servers with a clear separation:
  - **Data MCP** (exists in the prototype as `dmtool`): read and CRUD on worlds, campaigns, NPCs, sessions etc. Also works without a running app, e.g. from the terminal.
  - **App MCP** (new): controls the running app. The agent sees what is open (like Magpie's `current_view`) and can show instead of only describe: navigate to a page, open an entry in the side panel, highlight an element, switch campaign or world, open an editor with a draft (saving stays with the human), show a message.
  - Especially useful at the gaming table: "show me One-Eye's stat block", "next in initiative", "open the scene in the anchor", without the DM clicking.
  - Boundary: the App MCP only operates the interface. Changing data goes via the Data MCP, so that permissions and undo stay in one place. Everything the agent does in the app is visible (e.g. briefly highlighted) and stops as soon as the human clicks or types themselves.
  - Technically: the app reports its state and receives commands via a local connection (WebSocket or IPC in the desktop app); the App MCP is a thin adapter on top of it.
- Consequence for the architecture: if the agent app is to "read and edit everything" and Claude Code is the agent, it seems natural that files (Markdown + frontmatter, as in `elarion` today) are the source of truth. The WebApp then shows the released state. This is the same pattern as with `elarion`: repo as the workshop, Astro site as the published view.
- World change of a session, modelled as leanly as possible: the campaign has a home world. A session (or later an arc or a phase) can specify a different world, e.g. "Session 14 takes place in Faerûn". Effect: linking and search then look first at the content of that world, the assistant gets it as context, and on the world page of Faerûn the Elarion campaign appears as a guest. Nothing more is needed for now, no multi-world campaign as a type of its own.
- Agent app also for players (answers the question of what players need during the session): players use the same app with restricted permissions. In it: character creation (led by the agent if desired), character sheet, spell cards, own notes and logs, during the session their own character. The WebApp then stays lean: dates, compendium, released world, reading logs. The role logic from above applies unchanged, only the interface is shared: the game master sees Planning, Worldwriting and Run session, players see Character and Play session.
- Profile and settings following the standard: avatar with profile menu (name, profile & settings, appearance, log out), in the WebApp at the bottom of the sidebar, in the agent app at the top right. A settings screen with sections: profile, appearance (theme, language), agent, notifications, account.
  - Agent in the settings instead of in the chat: which agent (Claude Code, Codex, Gemini, with detection of whether the CLI is installed), model, test connection. This is a per-machine setting, because the CLI is installed locally. The chat only shows which agent is active, with a link to the settings.
- Command bar ⌘P like in VS Code and Magpie (template: Magpie `docs/03-screens.md`, "Command bar ⌘P"): one bar across the whole app, ⌘P opens it everywhere, ⌘⇧P with `>` directly for commands.
  - Fuzzy search (letters in order), results grouped (sessions, NPCs & locations, world, compendium, campaigns, commands) and sorted by best match, at most 5 per group.
  - Prefixes: `>` commands, `#` compendium, `@` world and campaign content, `!` sessions. Empty: next session and recently chosen.
  - Commands: Go to (modes, settings), Switch campaign, New (NPC, document, article, session, encounter, campaign, world), theme and language, Ask agent. Commands with text ("New NPC…" ("Neuer NSC…"), "Ask agent…" ("Agent fragen…")) switch the bar into an input mode.
- Navigation of the agent app by context instead of by activity: at the top three areas, **Dashboard** (everything across campaigns and worlds), **Campaigns** and **Worldbuilding**. Whoever is in a campaign sees a context bar set apart below it: which campaign (selection as a sub-level), and within it the modes **Plan** and **Run**. In worldbuilding correspondingly: which world, and within it the wiki. One-shots are campaigns.
- Several rule systems: the system is a property of the campaign (a campaign plays by one system). An own world is system-neutral and gets no system; the same world can carry campaigns in different systems. Official settings belong to a system (Faerûn to D&D, the Sixth World to Shadowrun); when creating, the system choice filters the list of settings. Compendium, stat blocks, encounter difficulty and character sheet depend on the system. Start: only D&D 5.5e (2024) active, Daggerheart and Shadowrun visible as "planned". The list of settings per system is maintainable, plus free input for settings that are (still) missing.
- Worlds and campaigns have an appearance: colour and an optional cover image, both changeable at any time. The cover image replaces the colour gradient in the banner and on cards; the colour remains for small markers (dots, avatars).
- Account: log in and log out via Keycloak, no account switching in the app.

- NPCs are articles like all others: name, role, faction and location at the top, then a main text in Markdown, then the NPC fields (appearance, background, motivation, relationships, secret, rumours) as small Markdown fields. Loot is a list: items from the compendium (with short version on hover) or free entries like "30 GP".
- Simplify document types: **Plot** replaces "Part" and "Quest". A plot is a storyline or assignment and consists of scenes; a scene can be assigned to a plot, the plot lists its scenes. Alongside that, scene, location and note remain.
- Characters belong to a campaign, because the campaign defines the rule system. Continuing to play in a new campaign: "Transfer to another campaign" copies the character into a campaign with the same system; the copy remembers its origin, the original can retire. The game master of the new campaign can take over a character from an earlier campaign per player in member management.
- NPC character sheets are attached to the NPC (in the NPC editor "Create character sheet" ("Charakterbogen anlegen")), not to member management.
- Character sheet modelled on D&D Beyond, in our design: header with XP bar, short and long rest, heroic inspiration; HP with heal/damage and temporary HP; passive perception, investigation, insight and senses; proficiencies and training; defences and conditions; tabs actions (attacks from the inventory with hit and damage), spells (tick off slots), inventory (structured items, equipped yes/no, AC from armour and shield), features, background, notes.
- Encounters following the DMG 2024: per encounter you choose the participants (default: all active characters of the group, allied NPC characters optional). The budget is the sum of the XP per character by level for Low, Moderate and High; the enemies' XP are added without a multiplier.
- Custom stat blocks as an entry of the campaign (like NPCs): all fields of a monster stat block, CR with XP automatically, sections (traits, actions, bonus actions, reactions, legendary actions) in Markdown, can also start as a copy of a compendium monster. Usable in the encounter and as an NPC's stat block.
- Play rhythm visible in session planning: the rhythm is shown above the session list (changeable), below it the next free dates derived from it; a click creates a session on that date. "New session" ("Neue Session") takes the next free date. The date poll proposes the free dates.
- Date poll as a flow of its own: the status "Date poll" ("Terminumfrage") opens the setup of the proposals; while it is running, the game master sees the votes per proposal, can add or remove proposals and fix a date.

- Unified document editor, two columns: on the left the title and a large Markdown field for the content, on the right a metadata column depending on the type (NPC: role, faction, location, stat block, character sheet, loot, then the detail fields; document: type, associated plot; world article: short description, category, status). On narrow screens the metadata column slides below the content.

- Characters global per user: the area "My characters" ("Meine Charaktere") shows your own characters across all systems; when creating, you first choose the system. Assignment happens in the campaign (context mode "Characters"): players assign their own characters with a matching system, the game master creates characters for players directly in the campaign. A character plays in one campaign at a time; earlier campaigns remain as history.
- Compendium per campaign, because it depends on the rule system: as a context mode of the campaign instead of a global area.
- Status dots (sessions, encounters, articles) explain themselves via tooltip instead of a legend.
- Loot with dice values: "2W6 GM" is recognised as dice (also English 2d6), with average and a button to roll.
- Article as a document type of its own, in the world and in the campaign, with the categories of the Elarion wiki (General, Geography, Settlement, Building, Realm, Person, Organisation, People, Culture, Religion, Deity, Myth, Custom, Language, Title, Profession, Military, Conflict, Item, Material, Vehicle, Technology, Spell, Law of nature, Document, Text, Plot, Report).
- An NPC's faction and location refer to articles (campaign or world), not to free text. If the article is missing, you create it directly from the field. The references are the basis for the graphical view with drill-down.
- Initiative following PHB 2024: identical monsters share one roll and act together, named NPCs roll individually.
- Background with a subtle, static light gradient (like Magpie), in dark and light mode.
- Players in the agent app: a campaign in which you play opens in the Studio with the modes Sessions, Characters, Compendium (instead of Plan, Run, Members). The assistant works there with player permissions: it sees the group, sessions, logs (the game master's logs only after the session), released NPCs without secrets, world and compendium, but no campaign documents, encounters, plans or preparation tasks. It can write logs under the player's own name and vote in date polls.
- The permissions apply in the MCP server itself, not only in the interface: every tool checks the user's role in the campaign, like the HTTP API. Other people's campaigns are locked.
- A player's agent has no file access (the files in the workspace contain all secrets) and runs in its own, empty folder.

- **Session as a flow:** The session plan is a section of the plots' scene graph: start scene plus the scenes that are realistically going to come up. Run always shows one scene (read-aloud text, sequence, NPCs present, clues that can be revealed, encounters) and below it the transitions. The path played is saved as a path, even if it jumps or goes back. Improvised parts are notes on the path. Scenes not played stay in the plot. A draft for the DM log is created from the path.

## Decisions

- Rule systems (2026-11-25, prototype): the system is attached to the campaign (`ruleset`) and to the character (`system`). Compendium entries and stat blocks carry a `system` (D&D entries without the field count as D&D 2024). In the client, search, command bar and all selections only see the compendium of the active campaign's system; references still resolve across everything. System-dependent pages (character creation and sheet, stat block editor, difficulty, round tracker) choose their variant by the system; the Mausritter parts live in `web/systems/mausritter` and `server/mausritter.ts`. System-specific character data lives in an object of its own (`ch.mr`).
- Mausritter has no difficulty calculation in the rulebook. The tool uses a rule of thumb (rounds the group needs versus rounds the enemies need) and says so in the interface. In addition, reaction roll and morale, which decide the encounter in the rulebook.

- Campaign articles have the same layout when reading and editing: text on the left, metadata on the right (Classification, Comes from ("Kommt von"), What happens next? ("Wie geht es weiter?"), Sub-articles, Encounters). The scene graph of a plot sits below the text, because it needs width.

- Plot and scene share the text: the plot summarises (what it is about, framing, open points), the scene contains everything you need at the table (read-aloud text, checks, enemies, loot, variants). A scene is a section you play in one go, not every paragraph.
- Phases are plots: Arc → Phase → Part or Quest → Scene.

- Order: every article can have a field `order`, its position among its siblings. Without `order` the previous sorting applies (group, then name). It is changed in the tree under Plan by dragging or Alt+↑/↓, and only among siblings. The parent is changed by "Belongs to" ("Gehört zu") in the editor.

- Run shows no graph, but three columns: From where (path taken marked, other entries dimmed), Now, Where to. The graph remains in the plot view for planning.

2026-11-23:

- Players can be in several groups: one account, several campaigns.
- A session can take place in a different world than the campaign (see Ideas: world change of a session).
- Sharing NPCs, locations and encounters between campaigns of the same world: left out for now. Each belongs to one campaign.
- Official settings: make content from sourcebooks linkable if we get it from an official source without paying. Otherwise it stays at name, notes and source reference. To check: as far as I know, the SRD 5.2.1 (CC-BY) contains rules, but no setting content such as Faerûn locations.
- Agent app: completely standalone, not an extension of Magpie. We may draw heavily on Magpie for inspiration and take over code.
- Several rule systems yes (e.g. Daggerheart, Shadowrun), to start only D&D 5.5e (2024).
- One-shots are campaigns (type one-shot), not a concept of their own.
- The app runs locally, and we also build a server (for sync between the group's machines and for the WebApp). We define the architecture later, when it becomes concrete.

2026-11-24:

- Multi-line texts are Markdown throughout the whole system.
- The encounter difficulty follows the DMG 2024 and calculates with the characters taking part in the encounter.
- Article categories as in the Elarion wiki, the same for world and campaign.
- The agent app is for all campaign members, not only for the game master. What someone sees and may do depends on their role in the respective campaign, also for the agent. Since 2026-12-22 the access of an agent to files and web no longer follows the role ([ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md)).

- Articles are the basic structure for world and campaign: category plus parent, as in Elarion. Plot, location and note are categories. This also settles the question of whether "article" replaces the type "location": yes.

- Scenes form a graph: a scene has transitions (follow-up scene plus condition as text). Transitions may cross plot boundaries. Free scenes (without transitions, can be jumped to at any time) are allowed. States such as "clue found" do not exist for now; the condition is only text.
- While running, the path played is saved per session (scenes and improvised notes, in order). "Step back" undoes the last step; a jump to another scene is recorded as a step.
- Imported documents get their parent from the folder as in Elarion (everything in an arc belongs to the arc's plot).

2026-11-26:

- Architecture defined, see [02-architecture.md](02-architecture.md): web app (React + Vite) and agent app (Electron + React) as npm workspaces with the libs `design-system` and `shared`, backend following World Builder (Clean Architecture, Aspire, GraphQL/Relay, MCP) with MongoDB, login via Keycloak.

- The purpose of the web app is the same as that of the agent app, only the agent app is agent-supported. Pages and domain components therefore live in `@lorewyrm/shared`.
- No BlockNote: texts are plain Markdown, edited with CodeMirror 6, displayed with react-markdown and our own auto-linking. This settles the question of the editor for longer texts.
- The web app's BFF lives in the API. The Studio also runs on Windows. A local cache in the Studio (reading offline at the gaming table) might be cool, but is not in the initial scope.

2026-11-27:

- No event sourcing: we stay with MongoDB with aggregates as documents. A version view per document would still be possible (snapshot per save).
- Deployment on a Kubernetes cluster, infrastructure setup with Terraform. There must be no breaking changes, everything must be migratable in a rolling fashion.
- CI will be GitHub Actions. MongoDB Atlas (free tier). Deprecated APIs are removed as soon as there has been no usage for two weeks. The Kubernetes provider will be DigitalOcean, our own Hetzner machine or bare metal; with Hetzner, MongoDB runs there too.

2026-12-16:

- Images: covers (and later maps) live in a GridFS bucket `images` in the same MongoDB. The client scales them to at most 1600 px before the Base64 upload through GraphQL, the server accepts at most 2 MB and delivers them authorized through `/images/{id}` (Studio: `lorewyrm-image://`). Details: [ADR-004](14-decision-log/adr-004-cover-images-in-mongodb-gridfs.md).

2026-12-17:

- Generic rule systems: a rule system is a plugin of data (entries with `choices`, `grants`, `progression`, `rolls`, ratings and capacity, plus sheet, workflows and theme) and a small JavaScript bundle built from TypeScript. The server runs it with Jint, the client in a web worker, both behind a versioned host API; patch and minor updates of a plugin apply automatically, a new major needs a confirmation per campaign. Our own plugins live in `src/systems/*` and are installed the same way community plugins will be. The prototype's branches per system are not carried over. Sheet, workflows and theme are data that generic components render ([ADR-011](14-decision-log/adr-011-declarative-plugin-ui.md)). Details: [ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md) and [02-architecture.md](02-architecture.md#rule-systems-as-plugins).

2026-12-18:

- Scene graph: arrows and conditions are drawn along the points of the automatic layout, long conditions are shortened in the graph and complete in the panel and in the scene. This settles the question of overlapping conditions.
- Plan mode: a tree of the storyline only (plots, scenes and what hangs below them). Arcs and phases are plots. The same articles stay reachable under Articles.
- Encounters: one encounter belongs to at most one scene and one session. Without a choice, all active characters take part. Allies do not change the difficulty, because the DMG 2024 has no rule for them. The difficulty is calculated on every read and never stored ([ADR-020](14-decision-log/adr-020-encounters.md)).
- Character creation D&D 2024: the rules live in the plugin, not in the domain. Origin is two steps, background and species. Options come from the compendium entries that are open in the character's current campaign; without a campaign only the free rules. The server refuses locked options when saving ([ADR-019](14-decision-log/adr-019-compendium-entries-in-rule-plugins.md)). Not part of it: level up, gold spent on extra equipment.
- Transitions belong to the scene they start from ([ADR-014](14-decision-log/adr-014-scene-transitions-on-the-source-scene.md)).
- Data MCP (2026-12-18): the server offers agents the operations of the UI at `/mcp`, with exactly the rights of the signed-in user. Tools only send existing commands and queries; rights and book licences are checked in the handlers ([ADR-003](14-decision-log/adr-003-authorization-in-the-application-layer.md), [ADR-008](14-decision-log/adr-008-book-licenses-per-user-and-campaign.md)). One tool is one command, and the content search covers names and aliases, not the text. Details: [02-architecture.md](02-architecture.md#data-mcp).
- Running a session (2026-12-19): three columns (where from, now, where to) instead of the graph, which stays in the plan mode; every scene stays reachable. Path, live notes and fights are saved with the session and only the game master sees them. A fight is a copy of the encounter. Equal monsters share one initiative, NPCs and characters roll alone; characters keep hit points and conditions on their sheet ([ADR-023](14-decision-log/adr-023-running-a-session.md)).
- App MCP (2026-12-19): the agent in the Studio steers the app only through the commands of ⌘P, on a second server next to the data MCP. It may show things and move the position in a running session, but not write data; the one exception is "next turn", with undo. A click or key press outside the agent panel takes the control back ([ADR-025](14-decision-log/adr-025-steering-the-app-through-its-commands.md)).
- Print views (2026-12-19): character sheet, spell cards and monster cards are web pages with print CSS and `window.print()`, no PDF library. The rule plugin declares the layout of the sheet, the print language is independent of the app language, and of a locked book entry at most the name is printed. The layout follows the official sheet, without artwork of Wizards of the Coast ([ADR-026](14-decision-log/adr-026-print-views.md)).
- Session logs (2026-12-19): player entries are private until their author releases them one by one, also for the game master. Players read the game master log once the session is marked as played; its secret part stays hidden until the author releases it explicitly. Everybody can write several entries per session and changes only their own, co-DMs included ([ADR-027](14-decision-log/adr-027-session-logs.md)).

2026-12-21 (analysis of plugins and compendium):

- Plugins: one repository per system, starting with `lorewyrm.plugins.dnd2024`. It is public, with code and SRD (CC BY 4.0 with attribution) and never book text; a check in its CI guards that ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- Upload: one endpoint `POST /admin/packages` for plugins and content packs, recognized by the content. A plugin package may bring its own compendium packs ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- SRD: it lives in the plugin repository as a maintained source. The plugin brings the rules, the SRD entries and later the SRD as a readable book ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Books: they lie as layers over the SRD, which is always the fallback. One content pack per book, also because of the upload limit; `dnd-2024-core` is retired ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- SRD layer: it comes from the highest installed release version of the plugin, starting with the first one that contains it ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Books that contradict each other: the newest source (`published`) wins, the game master orders the books per campaign, and a warning appears on import and unlock when rule data differs. No choice per entry ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Plugin API: a version of its own (major.minor is the API version) and its own npm release from the app repository, for now without a repository of its own ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Studio and new API minors: the server picks the plugin version the client can run (header `X-Plugin-Api`). No forced update of the Studio ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Migration and cleanup: existing content must be migratable with every plugin version (`stateVersion`, `migrate`, `replaces`). An administrator can clean up obsolete entries, packs, plugin versions and images, never automatically ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- Package names: `@lorewyrm/*` for all packages; the internal `@dm-tool/*` are renamed too ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).

2026-12-22 (these win where the analysis says something else):

- Superseded minor and patch versions of a plugin are replaced by the server on upload. "Never automatic" still holds for entries, images and old majors ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- The same version with other content is refused, for plugins and for content packs. The exception are `-dev` versions ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- The stored calculation of a character names the versions of the content packs it used, next to the plugin version ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- A new pack version or another order of the books leads to a new calculation when the sheet is opened. With locked options the old one stays ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- `@lorewyrm/plugin-api` and `@lorewyrm/cli` are under the MIT license ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- `@lorewyrm/plugin-api` and `@lorewyrm/cli` are published automatically after every successful deploy when their version is not on npm yet; the workflow sets the tag ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Plugins and book packs are released automatically after the merge, without an approval per release. Every check before the upload has to be green ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- Backups of a migration run are deleted automatically after 30 days. Only an administrator takes a run back ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- The book packs live in the private repository `lorewyrm.packs.dnd2024` ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- The SRD as a readable book comes after version 1.0.0 of the plugin ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).

2026-12-22 (tidying up, release 0.2.0):

- World members: every member of a live campaign is a reader of its world, derived on every read and not stored, so that joining a campaign is enough to see its world ([ADR-029](14-decision-log/adr-029-inherited-world-members.md)).
- Layout: the design system owns the layout and four breakpoints. Pages query the main area, not the window, and use the full width, so that they also fit beside the agent panel ([ADR-030](14-decision-log/adr-030-layout-breakpoints-and-container-queries.md)).
- Person fields: `residence` is now `location`, `affiliation` is `faction`, and the role is free text, because the old names said less than they meant and a role needed an article of its own. The former names are still accepted ([ADR-031](14-decision-log/adr-031-fields-of-a-person.md)).
- View state: tab, search, filters, loaded pages and the selected detail are in the URL, so that a view can be sent as a link and Back undoes a filter ([ADR-032](14-decision-log/adr-032-view-state-in-the-url.md)).
- Theme and language are preferences of the user, saved on the server, so that nobody has to choose them again in every browser and in the Studio ([ADR-033](14-decision-log/adr-033-user-preferences.md)).
- Agents outside the Studio sign in at the data MCP with a client ID metadata document (trusted vendors) or the fixed client `lorewyrm-mcp` (agents on the user's computer), always with consent. Dynamic client registration stays closed ([ADR-034](14-decision-log/adr-034-agents-outside-the-studio.md)).
- Publishing: one status `Published` replaces "Canon" and the release of NPCs; it decides what players and world readers see. The migration published nothing ([ADR-035](14-decision-log/adr-035-published-articles-are-what-players-see.md)).
- Rarity: the plugin declares the scale, the platform owns the colors, so that rarity looks the same in every system ([ADR-036](14-decision-log/adr-036-rarity-of-entries.md)).
- Refreshing: a view loads its data again on demand, when the window comes back and when the connection returns, without losing input. Live updates are a task of their own ([ADR-037](14-decision-log/adr-037-refreshing-data.md)).
- Tool panel: linked entries and the compendium open in a panel beside the page instead of a modal sheet, so that the game master can read and go on working ([ADR-038](14-decision-log/adr-038-tool-panel.md)).
- NPC secrets: motivation, relationships and rumours are for game masters only, like the secret ([ADR-017](14-decision-log/adr-017-npcs-are-articles.md), [ADR-035](14-decision-log/adr-035-published-articles-are-what-players-see.md)).
- Agents in the Studio: all sessions share the workspace `~/.lorewyrm`. Files (off, read, read and write) and web are a setting per agent, off at first, and no longer follow the campaign role, because it is the person's own computer ([ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md)).
- Studio skills: the app ships skills for the agents (`brainstorming`, and our own `autor`, `dungeon-master`, `charakter`). The person's own skills and agent settings stay out ([ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md)).
- Plugin sandbox: a gap that let a plugin reach the network from the web worker is closed, and CI checks it. A plugin can still ask the host for a compendium entry by id, on purpose ([ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md)).

2026-12-23 (plugin foundation, release 0.3.0; what is not built yet is noted in the ADRs):

- CI access: the Keycloak client `lorewyrm-publisher` with the role `package-publisher` may upload packages and nothing else ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- Upload is all or nothing: every part is checked first and the plugin is written last. A failed golden case refuses the package, a missing `golden.json` only warns ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- A system with an installed release plugin is active without a catalog entry, a prerelease activates nothing ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- The image will no longer contain the D&D plugin. A CI job will run the golden cases of the plugins in production against the app, so that a rule fix needs no app deploy and an app change does not silently break a plugin ([ADR-039](14-decision-log/adr-039-plugins-and-content-packs-outside-the-app.md)).
- `requires` of a content pack only warns on import; the CI of the packs checks it strictly ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- `GET /api/plugin-host` needs no sign-in, so that the CI of a plugin can check its release; content packs are listed only for `administrator` and `package-publisher` ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Replaced plugin versions: if the new one needs a newer API, the highest version per older API minor stays. Number, checksum and replaced entry ids of a deleted version are kept, so it cannot come back ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Prereleases are chosen, and their packs imported, only with `RulePlugins:PreferPrereleases` in the environment Development ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- npm packages: a higher version in a pull request is the release, the same version with other content fails CI, previews (`-next`) are published by hand ([ADR-043](14-decision-log/adr-043-publishing-npm-packages.md)).
- Measures: metric or imperial is a preference of the user (default by language). Only the display converts, stored data stays ([ADR-044](14-decision-log/adr-044-measures-are-converted-for-display.md)).
- Inspecting packages: `lorewyrm inspect` writes a local HTML report instead of an admin view, so that it works before an upload and book content stays private ([ADR-045](14-decision-log/adr-045-inspecting-packages-with-the-cli.md)).
- Facets belong to the plugin, and the search looks only at open layers ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Date of a book: `published` is optional, `YYYY-MM` or `YYYY-MM-DD`; a month counts as its first day. Without a date a book is the oldest, and equal dates fall back to the rule for the same source ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Order of the books: who may unlock books may order them, also with the keyboard. A newly unlocked book is placed by its date, a locked one loses its place with the next change. Without a campaign only the date counts ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- The books of a campaign win over those that only the caller owns, so that player and game master calculate a character with the same version ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- A contradiction is a difference in the rule data. Translated labels inside it count as text and do not warn ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- A changed order recalculates a character only when an entry it uses has another version now, and only while the stored one is still open, which for the owner of the character is decided with the books of the campaign and their own books, and for everyone else only with the books of the campaign. This replaces the statement of the analysis that the old calculation stays until the next one ([ADR-041](14-decision-log/adr-041-separate-versions-of-app-api-plugins-and-packs.md)).
- Search text: one per source of a layer, without the slug, so that a search never finds the name of a closed book ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Identical entries of two packs stay two layers, because a pack owns its layers alone. The answer lists the sources of all live layers ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Same source in two layers: the plugin wins for the SRD, otherwise the pack imported first; the date of the first import is stored ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- An entry with only removed layers still resolves by id ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Rewriting entries into layers: the migration compares every answer and aborts the start on a difference, without writing. The former fields stay until a later release ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Deploy: the workflow waits until the new server is ready and fails after 5 minutes, the old one keeps running ([ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Migration: a dry run before the release of a plugin stops it on a failure. A failed migration loses nothing, the old state stays and the character is marked ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).

2026-12-23 (migration of characters and stat blocks):

- A new major: the game master sees and confirms it in the campaign, the owner of a character without a campaign confirms it at the character. Until then both keep the former major ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- An administrator takes a run back from the list of runs in the administration. What was changed since the run stays untouched and is named ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- After a failure or a run that was taken back, a character stays playable with its stored values. Level-up and other changes are locked and the sheet says why. Only a higher version of the same major tries again, not every opening. A refused major stays refused when the character changes its campaign, but its hold ends outside of it ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- A character that needs a locked book waits and is not a failure ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- The backups of a run are deleted 30 days after it, an exception to "never automatic" ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).

2026-12-24 (compendium layers and migration, release 0.4.0; what is not built yet is noted in the entry or its ADR):

- Entry views: the plugin describes the card and the stat block of an entry type as data and the app renders them, so that the app no longer knows the data of one rule system. An unknown format shows nothing, the former parsers stay as a fallback ([ADR-046](14-decision-log/adr-046-entry-views-from-the-plugin.md)).
- SRD as a book: `srd` sources with chapters can be read by everyone, with attribution. They cannot be assigned or unlocked and are not in the book administration ([ADR-008](14-decision-log/adr-008-book-licenses-per-user-and-campaign.md), [ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Chapters belong to a pack, and a book is shown with the chapters of one pack, so that it never mixes two ([ADR-010](14-decision-log/adr-010-book-content-in-content-packs.md), [ADR-040](14-decision-log/adr-040-compendium-entries-with-layers.md)).
- Retiring a content pack can be undone. Licenses and unlocks stay, no upload or server start brings the pack back, and packs that come with a plugin cannot be retired ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- A pack that a plugin brings is refused when uploaded on its own as a content pack, because that would make it possible to retire it. Not built yet.
- Replaced entry ids (`replaces`): the old id resolves at once, and a run with a backup rewrites the references without marking texts as edited. Circles, two entries replacing one id and a change of type or rule system are refused ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- Trial migration: its report has only ids, numbers and cleaned error messages, because CI logs are public ([ADR-042](14-decision-log/adr-042-migration-and-cleanup-of-plugin-data.md)).
- Armor and shield: which armor a feature needs and its armor class formula are data on the entry (`armorRules`), not ids in the code, so that content packs can use them. The app shows the consequences and never refuses equipping ([content packs](03-content-packs.md), [ADR-005](14-decision-log/adr-005-generic-rule-systems-as-plugins.md)).

## Open questions

- May a world have several rule systems (Elarion with D&D and Mausritter)? Campaigns already pick their own system; the question is about world content such as stat blocks.
- Mausritter difficulty: is the rule of thumb enough, or rather only hints (warband size, armour, morale) without a rating?

- Server architecture (later, when it becomes concrete): what lives locally, what on the server? How does that fit with files as the source of truth (local files + sync, or server as the source and a local cache)? How does it work offline at the gaming table?
- Agent app for players: do players need their own agent CLI (Claude Code, Codex, Gemini) with their own subscription, or is the agent optional for them and everything also works by hand? Does the app have to run on Windows?
- World change: only per session, or also per arc or phase? And can items, NPCs or notes from the guest world be "taken along" into the home world?
- How does content get from the agent app into the WebApp: release per entry (like `status: canon`), sync via Git, or a shared database? **Answered:** the server is the source, and players see an article once it is published ([ADR-035](14-decision-log/adr-035-published-articles-are-what-players-see.md)).
- What does a player need during the session: only their own character, or also a shared view (e.g. initiative order, handouts, map)? If the agent app is also for players, that belongs there and not in the WebApp.
- Which questions may the WebApp assistant answer, and who bears the costs?
- History and undo: is Git history enough (with files as the source), or is a version view in the interface needed?
- Contributors: may they publish directly (`canon`), or is approval by the owner needed (review like a pull request)? **Answered 2026-12-22 ([ADR-035](14-decision-log/adr-035-published-articles-are-what-players-see.md)):** publishing is an explicit action without an approval step; whoever may edit an article may publish it.
- Player logs: may the game master comment on player logs or mark them as "canonical"? Their visibility was decided on 2026-12-19, see "Session logs" under "Decisions".
- Co-DM: do two game masters share one campaign with all its secrets? **Answered 2026-12-19 for session logs ([ADR-027](14-decision-log/adr-027-session-logs.md)):** yes, they read each other's logs with the secret part, but each changes only their own.
- Which official settings belong in the starting list for D&D 5.5e, and which are meant by "the new settings" (e.g. those newly republished in 2024/2025)?
- Images: are AI-generated images allowed?
- Characters: may a character play in several campaigns at the same time (e.g. a one-shot alongside the main campaign)? Is "assign" enough for continuing to play, or should it be the same character with a shared history across several campaigns? And what if the new campaign has a different system (conversion)? Who may kill a character or send it into retirement (player, game master, both)? Multiclassing from the start? **Answered 2026-12 ([ADR-013](14-decision-log/adr-013-characters-belong-to-users.md)):** one campaign at a time, the earlier ones stay as history. Continuing to play is an assignment; a copy that remembers its origin is for a second campaign. Only campaigns of the same system. The player and the game masters of the current campaign change the status. Still open: conversion between systems and multiclassing.
- Members: are there "readers" for worlds (read only, not write)? May a campaign have several game masters with equal rights? **Partly answered 2026-12-22 ([ADR-029](14-decision-log/adr-029-inherited-world-members.md)):** yes, members of a campaign read its world. Still open: several game masters.
- Licence: what happens to content an agent has written from book content (e.g. an NPC with a book stat block) when someone without an unlock sees it?
- App MCP: which commands are really needed (navigation, side panel, highlighting, initiative)? May the agent prefill forms, or only show? One server for both or two separate ones? **Answered 2026-12-19 ([ADR-025](14-decision-log/adr-025-steering-the-app-through-its-commands.md)):** no list of its own, the agent uses the commands of ⌘P that only show something or move the position in a running session. It may open the editor of the open article with a draft; saving stays with the person. Two separate servers: the data MCP on the server and `lorewyrm-app` in the Studio.
- ~~Agents in the chat panel (headless, structured) or as a real terminal like in Magpie (full agent interface, follow-up questions, approvals)?~~
  Decided on 2026-12-19: **a real terminal**. The agent CLIs already bring approvals, follow-up questions, resuming and their own commands; a chat panel would rebuild all of that three times and lag behind every release. Working sessions are therefore terminals in a panel next to the page. Small jobs (draft of a session log, summary, style check) run headless and show their result as text to copy. See [ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md).
- Plot instead of Part and Quest: is one type "Plot" enough, or does a quest need fields of its own (quest giver, reward, status open/done)? Can plots be nested (main plot with side plots)?
- Stat blocks: only per campaign, or also at world level, so that several campaigns of the same world can share them?
- Campaign articles and world articles: when is a campaign article (e.g. a faction that only appears in this campaign) promoted to a world article?
- Further reference fields: should relationships (NPC to NPC) and the category-specific fields from Elarion (ruler, capital, seat, homeland …) also become references?
- Codex and Gemini for players: there, file access cannot yet be blocked, so for now only Claude Code. With a real architecture (server as the source, local copy only with the released data) this resolves itself, because a player's machine does not have the secrets in the first place. **Answered 2026-12-22 ([ADR-024](14-decision-log/adr-024-local-agents-in-the-studio.md)):** file access is a setting per agent for every CLI, off at first and independent of the role; with files off, Codex and Antigravity run in a sandbox on macOS and are refused on Windows.
- Scene graph: will states instead of text conditions (clue found, NPC dead) be needed later, so that the graph shows which paths are still open? Should scene positions in the graph be movable by hand, or is the automatic layout enough?
- Hierarchy: must a scene always be a child of a plot, or may it hang loose in the campaign (allowed today)? Side plots are possible (plot with a plot as parent); the scene graph of a plot also shows the scenes of its side plots.
