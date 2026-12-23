# Work with an agent

An agent reads and writes the campaign over MCP with the rights of its person. Outside the Studio it connects to the server, in the Studio it
runs in the panel `Agent`, reaches the same tools through the Studio, and can also show things in the app.

## Sub-features

- `agent-read` finds campaigns and articles, and nothing its person may not see.
- `agent-write` creates an article that the person sees in the app.
- `agent-panel` starts and ends an agent in the Studio.
- `agent-steer` opens a view in the Studio. It cannot run a command that changes data.

## How to get to it (user POV)

- Any agent that speaks MCP: the address `/mcp` of the server, see `docs/06-connect-agents.md`.
- Studio: `Open agent` in the header or in the command bar, then `Start session`. Or the command bar (⌘P) with `Ask agent…`.
- Studio: `Settings`, `Agent` chooses the program, its model and its access.

## Driving it with verify.ts

Preconditions: none. `mcp` calls the server like an agent outside the Studio. `agent` calls it like the agent that runs in the panel. That program
is a stand-in from `smoke/fake-agents/` that never calls a model.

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

- **An agent in the Studio.** It has the tools of the server and those of the app.

```steps gm on studio
signin
click button "Open agent"
click in complementary "Agent" button "Start session"
see in complementary "Agent" tab /^Running/
agent get_article {"articleId":"<article>"}
answer "backwards"
agent current_view
answer "\"kind\": \"app\""
```

- **It opens a view, but changes nothing on its own.** The person first writes to it, as the last click was theirs.

```steps gm on studio
click in complementary "Agent" tabpanel /^Running/
type "Open the campaign"
press Enter
agent search_commands {"text":"Dimming","command":"campaign.switch"}
keep target hits 0 parameters campaignId
agent run_command {"command":"campaign.switch","parameters":{"campaignId":"<target>"}}
see h1 "The Dimming Lamps"
refused "only for the person" agent run_command {"command":"article.create","parameters":{"name":"Fog"}}
shot steered-by-agent
click in complementary "Agent" button ="End"
see in complementary "Agent" button "Start session"
gone in complementary "Agent" tab /^Running/
```

## Gotchas

- Not driven: `Ask agent…`, `Resume`, `Remove session` and the small jobs such as `Summarise`. `smoke/agent-panel.ts` covers them.
- `update_article` replaces the article, so it needs `name` and `category` again. Without them the server gives an agent no reason.
- MCP uses plain ids, GraphQL and the addresses of the app use encoded ones. For `goto` keep the id from `graphql`, for `mcp` and `agent` from `mcp`.
- A click of the person takes the app back: the agent may not open a view again until the person has written into its terminal.
- The panel shows a session that has ended only in the campaign it was started in.
- `agent` needs a running session.
