# Work with an agent

An agent reads and writes the campaign over MCP with the rights of its person. Outside the Studio it connects to the server, in the Studio it
runs in the tool `Agent` beside the page, reaches the same tools through the Studio, and can also show things in the app.

## Sub-features

- `agent-read` finds campaigns and articles, and nothing its person may not see.
- `agent-write` creates an article that the person sees in the app.
- `agent-languages` reads and writes the text of an article in a named language and assigns a text to another one.
- `agent-characters` creates, levels up, changes, equips and plays a character with the rights and rules of the app.
- `agent-panel` starts and ends an agent in the Studio.
- `agent-steer` opens a view in the Studio, also a character of the campaign that the agent has just created and that no player owns. It cannot run a command that changes data.
- `agent-sessions` ends a session, resumes it and removes it, with undo.
- `agent-kept` keeps a session and its output while another tool is shown, the panel is closed or another campaign is open.
- `agent-beside` keeps the navigation and the other tools usable beside the agent in a narrow window.
- `agent-jobs` does a small job on the open page without a session: `Summarise`, `Check style` or, at a session, `Draft session log`.
- `agent-link` opens a link with the agent in the web app, which has no such tool.

## How to get to it (user POV)

- Any agent that speaks MCP: the address `/mcp` of the server, see `docs/06-connect-agents.md`.
- Studio: `Agent` in the navigation `Tools`, or `Open agent` in the command bar, then `Start session`. Or the command bar (⌘P) with `Ask agent…`.
- Studio: `Settings`, `Agent` chooses the program, its model and its access.
- Small jobs: their buttons in the panel, or the commands of the same name.
- In the panel: `Insert into the terminal` hands over the page that is open. `End`, `Resume` and `Remove session` under the terminal, `F6` leaves the terminal.

## Driving it with verify.ts

Preconditions: none. `mcp` calls the server like an agent outside the Studio. `agent` calls it like the agent that runs in the panel. That program
is a stand-in from `tooling/verify/fake-agents/` that never calls a model.

- **An agent writes.** It finds the campaign by its name and creates an article in it.

```steps gm
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"The tide clock","category":"Item"}
keep article id
mcp update_article {"articleId":"<article>","name":"The tide clock","category":"Item","content":"It runs *backwards* at night."}
mcp list_articles {"campaignId":"<campaign>"}
answer "The tide clock"
```

- **In a named language.** A second language is added, the first stays. A language that is not supported is refused.

```steps gm
mcp get_article {"articleId":"<article>"}
answer /"language":\s*"en"/
mcp update_article {"articleId":"<article>","name":"Die Gezeitenuhr","category":"Item","content":"Nachts läuft sie rückwärts.","language":"de"}
answer "The tide clock"
mcp get_article {"articleId":"<article>","language":"de"}
answer "Die Gezeitenuhr"
answer /"language":\s*"de"/
mcp get_article {"articleId":"<article>"}
answer "at night."
mcp list_articles {"campaignId":"<campaign>"}
answer /"languages":\s*\[\s*"de",\s*"en"\s*\]/
refused "is not supported" mcp update_article {"articleId":"<article>","name":"L'horloge","category":"Item","language":"fr"}
refused "already has a text" mcp assign_article_language {"articleId":"<article>","from":"de","to":"en"}
mcp create_article {"campaignId":"<campaign>","name":"The brine scales","category":"Item","language":"de"}
keep scales id
mcp assign_article_language {"articleId":"<scales>","from":"de","to":"en"}
answer /"languages":\s*\[\s*"en"\s*\]/
```

- **The person sees it in the app.**

```steps gm
signin
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Campaign modes" link "Plan"
click in navigation "Planning" link "Articles"
click treeitem "The tide clock"
see h2 "The tide clock"
see text "at night."
shot written-by-agent
```

- **Others get nothing.** The admin is no member, and the answer does not even tell that the campaign exists.

```steps admin
mcp list_campaigns
lacks "The Dimming Lamps"
refused "Not found" mcp get_campaign {"campaignId":"<campaign>"}
refused "Not found" mcp update_article {"articleId":"<article>","name":"The tide clock","category":"Item","content":"Mine."}
```

- **An agent builds a character** of its person, levels it up, equips it and tracks it. Ids of choices and options come from
  `get_character_workflow_step`.

```steps admin
mcp create_character {"ruleSystemId":"dnd-2024"}
keep pell characterId
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"app.name","name":"Pell Thorne"}
refused "deleting the character" mcp discard_character_workflow {"characterId":"<pell>"}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"class","entries":[{"id":"dnd-2024:class:fighter"}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"class","choices":[{"key":"dnd-2024:class:fighter#weapon-mastery-1","entries":["dnd-2024:weapon:battleaxe","dnd-2024:weapon:blowgun","dnd-2024:weapon:club"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"class","choices":[{"key":"dnd-2024:feature:fighter-fighting-style#fighting-style","entries":["dnd-2024:feat:archery"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"background","entries":[{"id":"dnd-2024:background:soldier"}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"species","entries":[{"id":"dnd-2024:species:human"}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"species","choices":[{"key":"dnd-2024:species:human#size","options":["medium"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"species","choices":[{"key":"dnd-2024:species:human#versatile","entries":["dnd-2024:feat:alert"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"abilities","choices":[{"key":"create#ability-method","options":["standard-array"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"abilities","choices":[{"key":"create#standard-array","assign":{"str":15,"dex":14,"con":13,"int":12,"wis":10,"cha":8}}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"abilities","choices":[{"key":"dnd-2024:background:soldier#ability-scores","assign":{"str":2,"dex":1}}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"class","choices":[{"key":"dnd-2024:class:fighter#skills","entries":["dnd-2024:skill:acrobatics","dnd-2024:skill:animal-handling"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"background","choices":[{"key":"dnd-2024:background:soldier#tool","entries":["dnd-2024:tool:dice"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"species","choices":[{"key":"dnd-2024:species:human#skillful","entries":["dnd-2024:skill:arcana"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"species","choices":[{"key":"create#languages","entries":["dnd-2024:language:common-sign-language","dnd-2024:language:draconic"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"equipment","choices":[{"key":"dnd-2024:class:fighter#equipment","options":["a"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"equipment","choices":[{"key":"dnd-2024:background:soldier#equipment","options":["a"]}]}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"details","choices":[{"key":"create#alignment","options":["neutral"]}]}
mcp complete_character_workflow {"characterId":"<pell>"}
answer "Armor Class"
mcp add_character_item {"characterId":"<pell>","entryId":"dnd-2024:armor:leather","isEquipped":true}
answer "armorClass"
mcp change_character_play {"characterId":"<pell>","resources":{"hitPoints":4},"notes":"Owes the ferry a favour"}
mcp start_character_workflow {"characterId":"<pell>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<pell>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp complete_character_workflow {"characterId":"<pell>"}
answer /"level":\s*2/
mcp get_character_play {"characterId":"<pell>"}
answer "Owes the ferry a favour"
```

- **The person sees the character in the app.**

```steps admin
signin
click in navigation "Areas" link "My characters"
click link /Pell Thorne/
see h1 "Pell Thorne"
see text ="Level 2"
text region "Hit Points" "Hit Points: 11 of 18"
shot agent-character
```

- **An agent in the Studio.** It has the tools of the server and those of the app.

```steps gm on studio
signin
click in navigation "Tools" button "Agent"
click in complementary "Tool: Agent" button "Start session"
see in complementary "Tool: Agent" tab /^Running/
agent get_article {"articleId":"<article>"}
answer "backwards"
agent current_view
answer "\"kind\": \"app\""
```

- **It opens a view, but changes nothing on its own.** The person first writes to it, as the last click was theirs.

```steps gm on studio
click in complementary "Tool: Agent" tabpanel /^Running/
type "Open the campaign"
press Enter
text in complementary "Tool: Agent" tabpanel "heard: Open the campaign"
click in navigation "Tools" button "Agent"
gone complementary "Tool: Agent"
click in navigation "Tools" button "Agent"
see in complementary "Tool: Agent" tab /^Running/
agent search_commands {"text":"Dimming","command":"campaign.switch"}
keep target hits 0 parameters campaignId
agent run_command {"command":"campaign.switch","parameters":{"campaignId":"<target>"}}
see h1 "The Dimming Lamps"
refused "only for the person" agent run_command {"command":"appearance.theme","parameters":{}}
shot steered-by-agent
agent list_campaigns
keep lamps "The Dimming Lamps" id
agent create_campaign_character {"campaignId":"<lamps>","forCampaign":true}
keep kestrel characterId
agent change_character_workflow_step {"characterId":"<kestrel>","stepId":"app.name","name":"Kestrel Vane"}
agent search_commands {"text":"Kestrel","command":"character.open"}
keep opened hits 0 parameters characterId
agent run_command {"command":"character.open","parameters":{"characterId":"<opened>"}}
see h1 "Kestrel Vane"
shot character-opened-by-agent
click in complementary "Tool: Agent" button ="End"
see in complementary "Tool: Agent" button "Start session"
gone in complementary "Tool: Agent" tab /^Running/
```

- **A session from a question,** in the campaign it is shown in once it has ended. `Ask agent…` starts one with it. `Escape` in the terminal is for the agent. `F6` leaves the terminal for the tab of the
  session, and there `Escape` closes the panel.

```steps gm on studio
click link "Lorewyrm home"
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
press "ControlOrMeta+Shift+p"
type "ask agent"
see option "Ask agent…"
press "Enter"
see dialog "Ask agent"
type "Plan the next session"
press "Enter"
text in complementary "Tool: Agent" tabpanel "started with: Plan the next session"
text in complementary "Tool: Agent" tabpanel "folder: agent-workspace"
click in complementary "Tool: Agent" tabpanel
press "Escape"
see complementary "Tool: Agent"
press "F6"
focused in complementary "Tool: Agent" tab /^Running/
press "Escape"
gone complementary "Tool: Agent"
click in navigation "Tools" button "Agent"
see in complementary "Tool: Agent" tab /^Running/
```

- **It goes on** behind another tool, in another place of the app and while the panel is closed. The output is still there.

```steps gm on studio
click in navigation "Tools" button "Compendium"
see complementary "Tool: Compendium"
gone complementary "Tool: Agent"
click in navigation "Tools" button "Agent"
text in complementary "Tool: Agent" tabpanel "started with: Plan the next session"
click link "Lorewyrm home"
see in complementary "Tool: Agent" tab /^Running/
text in complementary "Tool: Agent" tabpanel "started with: Plan the next session"
click in complementary "Tool: Agent" button "Close"
gone complementary "Tool: Agent"
click link /^The Dimming Lamps/
see h1 "The Dimming Lamps"
click in navigation "Tools" button "Agent"
text in complementary "Tool: Agent" tabpanel "started with: Plan the next session"
style complementary "Tool: Agent" width "660px"
shot session-kept
```

- **End it, resume it, remove it** and take that back.

```steps gm on studio
click in complementary "Tool: Agent" button ="End"
text in complementary "Tool: Agent" status "This session has ended."
click in complementary "Tool: Agent" button "Resume"
text in complementary "Tool: Agent" status "No web, no files. F6 leaves the terminal."
see in complementary "Tool: Agent" button ="End"
click in complementary "Tool: Agent" button "Remove session"
see text ="Session removed"
gone in complementary "Tool: Agent" tab
click button "Undo"
see in complementary "Tool: Agent" tab /^Ended/
shot session-restored
```

- **Something to work beside:** a session, an encounter, an NPC and a character that is not finished.

```steps gm on studio
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_session {"campaignId":"<campaign>","title":"Watch night"}
keep session id
mcp create_encounter {"campaignId":"<campaign>","title":"Ambush on the pier","sessionId":"<session>"}
mcp create_article {"campaignId":"<campaign>","name":"Old Ferrand","category":"Person"}
keep npc id
mcp update_article {"articleId":"<npc>","name":"Old Ferrand","category":"Person","content":"## Monday\n\nHe counts the lamps.\n\n## Tuesday\n\nHe buys wicks.\n\n## Wednesday\n\nHe sleeps in the boat house.\n\n## Thursday\n\nHe argues with the watch.\n\n## Friday\n\nHe drinks.\n\n## Saturday\n\nHe mends nets.\n\n## Sunday\n\nHe says nothing."}
click in navigation "Campaign modes" link "Characters"
click button "Create character"
see h2 ="Name"
click button "Next"
see h2 ="Class"
graphql { myCampaigns { id name sessions { id title } encounters { id title } characters { id status } articles { articleId name } } }
keep gid myCampaigns "The Dimming Lamps" id
keep gsession myCampaigns "The Dimming Lamps" sessions "Watch night" id
keep gencounter myCampaigns "The Dimming Lamps" encounters "Ambush on the pier" id
keep gcharacter myCampaigns "The Dimming Lamps" characters "DRAFT" id
keep gnpc myCampaigns "The Dimming Lamps" articles "Old Ferrand" articleId
click button "Start session"
see in complementary "Tool: Agent" tab /^Running/
```

- **No page scrolls sideways** at 1024 px with the agent open.

```steps gm on studio
size 1024 768
see complementary "Tool: Agent"
page /campaigns/<gid>/sessions/<gsession>/run?tool=agent
page /campaigns/<gid>/encounters/<gencounter>?tool=agent
page /campaigns/<gid>/characters/<gcharacter>/workflow?tool=agent
page /campaigns/<gid>/npcs/<gnpc>?tool=agent
page /compendium?tool=agent
see complementary "Tool: Agent"
shot beside-1024
```

- **Everything can be clicked** at 1024 px, also after scrolling: campaign and planning navigation and the other tools.

```steps gm on studio
size 1024 768
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
shot scrolled-1024
click in navigation "Planning" link "Encounters"
see h1 "Encounters"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Campaign modes" link "Members"
see h1 "Members"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in complementary "Tool: Compendium" button /Ember Dart/
see in complementary "Tool: Compendium" h2 "Ember Dart"
shot tool-1024
click in navigation "Tools" button "Agent"
click in complementary "Tool: Agent" tabpanel /^Running/
```

- **And at 800 px.** The panel lies over the page there and closes on the way to another page.

```steps gm on studio
size 800 600
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
shot scrolled-800
click in navigation "Planning" link "Encounters"
see h1 "Encounters"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Campaign modes" link "Sessions"
see h1 "Sessions"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Campaign modes" link "Members"
see h1 "Members"
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
see complementary "Tool: Agent"
scroll h2 "Sunday"
click in navigation "Tools" button "Compendium"
fill in complementary "Tool: Compendium" searchbox "Search the compendium" "ember"
click in complementary "Tool: Compendium" button /Ember Dart/
see in complementary "Tool: Compendium" h2 "Ember Dart"
shot tool-800
click in navigation "Tools" button "Agent"
click in complementary "Tool: Agent" tabpanel /^Running/
```

- **Leave the window as it was,** without the agent.

```steps gm on studio
size 1440 900
click in complementary "Tool: Agent" button ="End"
click in complementary "Tool: Agent" button "Close"
gone complementary "Tool: Agent"
```

- **A link from the Studio in the web app.** It has no agent. The page opens without a panel, and the other tools work.

```steps gm on web
signin
goto /campaigns/<gid>/npcs/<gnpc>?tool=agent
see h2 "Old Ferrand"
gone complementary /^Tool:/
gone in navigation "Tools" button "Agent"
click in navigation "Tools" button "Details"
see complementary "Tool: Details"
click in complementary "Tool: Details" button "Close"
gone complementary /^Tool:/
```

## Gotchas

- An agent cannot delete a character, override a calculated value or change the owner.
- Not driven: the guide that the server sends with `initialize`. `McpToolListTests` checks its length and that its tools exist.
- Not driven: the skills of the Studio, because the stand-in asks no model. Their evals do, see `docs/08-development.md`.
- Not driven: `Insert into the terminal` and the small jobs such as `Summarise`.
- At 800 px the panel lies over the page. The navigation stays above it.
- The blocks beside the agent add `Watch night`, `Ambush on the pier`, `Old Ferrand` and an unfinished character to the campaign.
- The steering block leaves the unfinished character `Kestrel Vane` in the campaign, which no player owns.
- `update_article` replaces the article, so it needs `name` and `category` again. Without them the server gives an agent no reason.
- MCP uses plain ids, GraphQL and the addresses of the app use encoded ones. For `goto` keep the id from `graphql`, for `mcp` and `agent` from `mcp`.
- A click of the person outside the agent and its button in `Tools` takes the app back: the agent may not open a view again until the person has written into its
  terminal or used `Ask agent…`.
- The panel shows a session that has ended only in the campaign it was started in, outside a campaign only in the same world.
- `agent` needs a running session.
