# Swap earlier choices at a level-up

A warlock gains levels and replaces a cantrip chosen before. What pointed at the old cantrip is asked again, the review names the swap, and the
finished sheet shows the new one. Everything else chosen before stays as it is.

## Sub-features

- `swap-one-list` shows the spells of all earlier levels as one list, not one for each level.
- `swap-save` keeps a swap after a reload, in the review and on the finished sheet.
- `swap-follow-up` asks again what pointed at the pick that left.
- `swap-back` puts a follow-up back when the swap is taken back.
- `swap-locked` refuses a change that the level-up does not offer.
- `swap-agent` lets an agent swap in the same way and says what was put back.

## How to get to it (user POV)

- The page of a finished character: `Level up`, then the steps `Features` and `Spells`.
- An agent changes a step of the level-up of a character of the player.

## Driving it with verify.ts

Preconditions: none. An agent builds the character, because the creation is not what this journey proves.

- **A warlock of level 1,** with two cantrips, two spells and an invocation.

```steps player
mcp create_character {"ruleSystemId":"dnd-2024"}
keep vesh characterId
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"app.name","name":"Vesh Marrow"}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"class","entries":[{"id":"dnd-2024:class:warlock"}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"background","entries":[{"id":"dnd-2024:background:soldier"}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"species","entries":[{"id":"dnd-2024:species:orc"}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"abilities","choices":[{"key":"create#ability-method","options":["standard-array"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"class","choices":[{"key":"dnd-2024:class:warlock#skills","entries":["dnd-2024:skill:arcana","dnd-2024:skill:deception"]},{"key":"dnd-2024:class:warlock#eldritch-invocations-1","entries":["dnd-2024:feature:warlock-armor-of-shadows"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"background","choices":[{"key":"dnd-2024:background:soldier#tool","entries":["dnd-2024:tool:dice"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"species","choices":[{"key":"create#languages","entries":["dnd-2024:language:common-sign-language","dnd-2024:language:draconic"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"abilities","choices":[{"key":"create#standard-array","assign":{"str":8,"dex":14,"con":13,"int":12,"wis":10,"cha":15}},{"key":"dnd-2024:background:soldier#ability-scores","assign":{"con":1,"dex":2}}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"equipment","choices":[{"key":"dnd-2024:class:warlock#equipment","options":["a"]},{"key":"dnd-2024:background:soldier#equipment","options":["a"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:eldritch-blast","dnd-2024:spell:poison-spray"]},{"key":"dnd-2024:class:warlock#prepared-spells-1","entries":["dnd-2024:spell:hex","dnd-2024:spell:charm-person"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"details","choices":[{"key":"create#alignment","options":["neutral"]}]}
mcp complete_character_workflow {"characterId":"<vesh>"}
```

- **A cantrip is swapped at level 2** and the swap outlives a reload. Two new invocations come on top, one points at a cantrip.

```steps player
signin
graphql { myCharacters { id name } }
keep web myCharacters "Vesh Marrow" id
goto /characters/<web>
click button "Level up"
see h1 "Level up"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 "Features"
click checkbox "Agonizing Blast"
click checkbox "Devil’s Sight"
click button ="Next"
see h2 "Spells"
click radio "Unseen Servant"
click checkbox "Poison Spray"
click checkbox "Chill Touch"
click in group ="Cantrip" radio "Eldritch Blast"
click button ="Next"
see h2 "Review"
settle
reload
see h2 "Review"
see text /Poison Spray swapped for Chill Touch/
click button "Finish"
see h1 "Vesh Marrow"
click tab "Spells"
see rowheader "Chill Touch"
gone rowheader "Poison Spray"
```

- **Level 3 shows one list and asks again.** The spells of levels 1 and 2 are one list. With `Eldritch Blast` goes what `Agonizing Blast`
  pointed at, and taking the swap back puts that back as well.

```steps player
click button "Level up"
see h1 "Level up"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 "Features"
click radio /^Fiend/
click button ="Next"
see h2 "Spells"
text group "Prepared Spells (earlier pick, level 1), Prepared Spells (earlier pick, level 2)" "3 of 3 chosen"
click radio "Misty Step"
click checkbox "Eldritch Blast"
click checkbox "Poison Spray"
see heading /Agonizing Blast 1 open/
click in group "Cantrip (earlier pick)" radio "Chill Touch"
shot follow-up
click checkbox "Poison Spray"
click checkbox "Eldritch Blast"
gone heading /Agonizing Blast/
click button ="Next"
see h2 "Review"
settle
graphql query($id: ID!) { character(id: $id) { draft { state } } } variables {"id":"<web>"}
answer /agonizing-blast#cantrip\W+entries\W+dnd-2024:spell:eldritch-blast/
```

- **An agent swaps in the same way.** It cannot change a skill, and it reads what was put back.

```steps player
refused "does not offer the choice" mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#skills","entries":["dnd-2024:skill:history","dnd-2024:skill:deception"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:chill-touch","dnd-2024:spell:mage-hand"]},{"key":"dnd-2024:feature:warlock-agonizing-blast#cantrip","entries":["dnd-2024:spell:chill-touch"]}]}
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:chill-touch","dnd-2024:spell:eldritch-blast"]}]}
answer "back to the earlier choice"
mcp change_character_workflow_step {"characterId":"<vesh>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:chill-touch","dnd-2024:spell:poison-spray"]},{"key":"dnd-2024:feature:warlock-agonizing-blast#cantrip","entries":["dnd-2024:spell:chill-touch"]}]}
```

- **The review names both swaps,** in dark, on a phone and in German, and the sheet follows.

```steps player
goto /settings/appearance
click radio "Dark"
settle
goto /characters/<web>/workflow
click in list "Steps" button /Review/
see h2 "Review"
see text /Eldritch Blast swapped for Poison Spray/
see text /Eldritch Blast swapped for Chill Touch/
axe main
scroll text /Eldritch Blast swapped for Chill Touch/
shot review-dark
size 390 844
unscrolled main
scroll text /Eldritch Blast swapped for Chill Touch/
shot review-phone
size 1440 900
settle
goto /settings/appearance
click radio "Light"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<web>/workflow
see last text /gegen .+ getauscht/
scroll last text /gegen .+ getauscht/
shot review-german
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
goto /characters/<web>/workflow
click button "Finish"
see h1 "Vesh Marrow"
click tab "Spells"
see rowheader "Poison Spray"
gone rowheader "Eldritch Blast"
shot sheet
reload
see rowheader "Poison Spray"
gone rowheader "Eldritch Blast"
```

## Gotchas

- The new pick of a level stays a list of its own beside the earlier ones, because it offers other spells: those already chosen are missing.
- Input is saved a moment after it stops, and `Saved` still stands for the save before. `Next` saves at once, so go on before a reload.
- Opening a step saves it too, which takes up to a second here, and leaving the page cuts it off. `settle` before `goto`, or the page opens on the step before.
- The field of what pointed at a lost pick is called `Cantrip (earlier pick)`, and `Cantrip` while it is new.
- Not driven: a swap of an invocation or a prepared spell, too many swaps, and a second class.
