# Link names in every language

A text links the names of articles and compendium entries in whatever language they are written. The text stays as it is, the preview and the
entry are in the language of the reader.

## Sub-features

- `foreign-link` links `Vicious Mockery` for a German reader, with the German preview and details.
- `foreign-link-article` links the English name of an article that is shown in German.
- `foreign-link-common-word` links no word that is common in the language of the text and a name in the other one.
- `foreign-link-locked` links no name of a closed book, in no language.
- `foreign-link-log` does it in a session log, whose language nobody knows.
- `statblock-links` links the names in the facts of a stat block too.

## How to get to it (user POV)

- Any article, session log, note, book, entry of the compendium or stat block of a campaign.

## Driving it with verify.ts

Preconditions: a fresh launch, or the book `Sample Handbook` is locked in the campaign. The language of `gm` changes and is set back.

- **Write in one language, read in the other.** The article about the toll is in English only. Its text names a spell, an article, a word that
  is common in English and the German name of a spell, and two names of the closed sample book.

```steps gm
signin
graphql { myCampaigns { id name } }
keep gid myCampaigns "The Dimming Lamps" id
mcp list_campaigns
keep campaign "The Dimming Lamps" id
mcp create_article {"campaignId":"<campaign>","name":"Das Zollhaus","category":"Building","language":"de"}
keep house id
mcp update_article {"articleId":"<house>","name":"The toll house","category":"Building","language":"en"}
mcp create_article {"campaignId":"<campaign>","name":"A price to pay","category":"Plot","language":"en"}
keep text id
mcp update_article {"articleId":"<text>","name":"A price to pay","category":"Plot","language":"en","content":"At The toll house Zara casts Vicious Mockery. Regeneration takes time. The Keen Caster fears the Höhlenkröte."}
graphql { myCampaigns { name articles { articleId name } } }
keep price myCampaigns "The Dimming Lamps" articles "A price to pay" articleId
goto /campaigns/<gid>/articles/<price>
see h2 "A price to pay"
see link ="Vicious Mockery"
see link ="The toll house"
gone link ="Regeneration"
gone link ="Keen Caster"
gone link ="Höhlenkröte"
graphql mutation { updateMyPreferences(input: { locale: "de" }) { errors { ... on Error { message } } } }
reload
see h2 "A price to pay"
see text "Zara casts Vicious Mockery. Regeneration takes time."
gone link ="Regeneration"
gone link ="Keen Caster"
gone link ="Höhlenkröte"
hover link ="Vicious Mockery"
see text ="Gehässiger Spott"
shot foreign-name-preview
click link ="Vicious Mockery"
see h2 "Gehässiger Spott"
shot foreign-name-details
click in complementary "Werkzeug: Details" button "Schließen"
hover link ="The toll house"
see text ="Das Zollhaus"
```

- **In a session log,** which has no language of its own: the German reader still gets the link, and the false friends stay plain.

```steps gm
graphql mutation { createSession(input: { campaignId: "<gid>", title: "Night of the toll", date: "2099-03-01T19:00:00" }) { session { id } errors { ... on Error { message } } } }
keep night createSession session id
graphql mutation { markSessionPlayed(input: { id: "<night>" }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
graphql mutation { addSessionLog(input: { sessionId: "<night>", kind: GAME_MASTER, text: "Zara used Vicious Mockery at The toll house. The Keen Caster fled." }) { errors { ... on Error { message } } } }
answer "\"errors\": null"
goto /campaigns/<gid>/sessions/<night>
see link ="Vicious Mockery"
see link ="The toll house"
gone link ="Keen Caster"
shot foreign-name-log
```

- **In a stat block** the facts link in the compendium, and the notes in one of your own.

```steps gm
goto /campaigns/<gid>/compendium/entries/dnd-2024%3Amonster%3Alich
see h1 "Lich"
see link ="Materialkomponentenbeutel"
shot statblock-links
graphql mutation { createStatblock(input: { campaignId: "<gid>", name: "Toll Keeper", data: "{\"hp\":9}", notes: "Shouts Vicious Mockery at the Keen Caster." }) { statblock { id } errors { ... on Error { message } } } }
keep keeper createStatblock statblock id
goto /campaigns/<gid>/statblocks/<keeper>
see h2 "Toll Keeper"
see link ="Vicious Mockery"
gone link ="Keen Caster"
shot statblock-notes
```

- **Back to English.**

```steps gm
graphql mutation { updateMyPreferences(input: { locale: "en" }) { errors { ... on Error { message } } } }
```

## Gotchas

- The article, the session log and the stat block of this journey stay in the campaign.
- The journey sets the language of `gm` to German and back. When it stops in between, launch again.
