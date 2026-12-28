# Create a world and a campaign

A game master creates a world of their own, then a campaign in it with a rule system, a party and a rhythm. Both appear on the dashboard.

## Sub-features

- `world-create` creates a world and opens its page.
- `campaign-wizard` walks through world, basics, party and rhythm and opens the new campaign.
- `campaign-dashboard` lists the campaign under "I lead" with its world and rule system.
- `campaign-private` keeps both invisible to people who are not members.

## How to get to it (user POV)

- Dashboard: the links `New world` and `New campaign`.
- `Worlds` and `Campaigns` in the navigation `Areas`, each with its own "New" link.
- `New campaign in this world` on a world. `New world` and `New campaign` in the menus `Switch world` and `Switch campaign`.
- Command bar (⌘P), then `>` and the name of the command.

## Driving it with verify.ts

Preconditions: a fresh launch. No world is called `Aerthos`.

- **Create the world.** The page of the new world opens.

```steps gm
signin
click first link "New world"
see h1 "New world"
fill textbox /^Name/ "Aerthos"
click button "Create world"
see h1 "Aerthos"
```

- **Create the campaign.** Every wizard step has its own `h2`. The last button opens the campaign.

```steps gm
click in navigation "Areas" link "Dashboard"
click first link "New campaign"
see h1 "New campaign"
click combobox /World/
click option "Aerthos"
click button "Next"
fill textbox /^Name/ "The Sunken Crown"
click combobox /Rule system/
click option "D&D 5.5e (2024)"
click button "Next"
see h2 "Party"
click button "Next"
see h2 "Rhythm"
shot before-create
click button "Create campaign"
see h1 "The Sunken Crown"
```

- **Proof.** After a reload the dashboard still lists both.

```steps gm
click in navigation "Areas" link "Dashboard"
reload
see in region "Worlds" link /Aerthos/
text in region "I lead" link /The Sunken Crown/ "Aerthos"
text in region "I lead" link /The Sunken Crown/ "D&D 5.5e (2024)"
shot dashboard
```

- **Not visible to others.** The admin is no member and sees neither.

```steps admin
signin
see h1 "Welcome, Ada Admin"
see text "Start your first campaign"
gone link /The Sunken Crown/
shot other-person
```

- **Stored.** The API returns the campaign with its world to the owner only.

```steps gm
graphql { myCampaigns { name world { name } } }
answer "The Sunken Crown"
answer "Aerthos"
```

```steps admin
graphql { myCampaigns { name } }
lacks "The Sunken Crown"
```

## Gotchas

- Not driven: a new world inside the wizard, an official setting, a one-shot.
- On a fresh launch only `D&D 5.5e (2024)` can be chosen. The others end in `(planned)` until an administrator installs their plugin, see
  `install-rule-system.md`.
- The journey creates new data each time. Run it once per launch, otherwise `Aerthos` matches twice.
- The entry points in `Areas` and the command bar are not driven by the journey. Drive them when a change touches them.
