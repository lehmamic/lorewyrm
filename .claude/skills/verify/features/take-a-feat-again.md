# Take a feat again at a level-up

A character that has a feat takes it once more. The feat then asks for more picks in the same choice: the earlier ones stay, only the new ones
are added.

## Sub-features

- `again-add` asks for six instead of three skills or tools after the second time, and for nine after the third.
- `again-stay` keeps the earlier picks locked and says why.
- `again-back` keeps the new pick as one too many when the player chooses another feat after all, and leaves the earlier picks once it is taken away.
- `again-swap` frees an earlier pick that a swap at the same level takes away, and locks it again when the swap is taken back.
- `again-save` keeps the new picks after a reload and on the finished sheet.
- `again-agent` lets an agent add picks in the same way and refuses to exchange an earlier one.

## How to get to it (user POV)

- The page of a finished character: `Level up`, then the step `Features` on a level that brings a feat.
- An agent changes a step of the level-up of a character of the player.

## Driving it with verify.ts

Preconditions: none. An agent builds the character, because the creation is not what this journey proves.

- **A human fighter of level 3** that has `Skilled` from its species.

```steps player
mcp create_character {"ruleSystemId":"dnd-2024"}
keep corin characterId
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"app.name","name":"Corin Vale"}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"class","entries":[{"id":"dnd-2024:class:fighter"}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"background","entries":[{"id":"dnd-2024:background:soldier"}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"species","entries":[{"id":"dnd-2024:species:human"}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"abilities","choices":[{"key":"create#ability-method","options":["standard-array"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"species","choices":[{"key":"dnd-2024:species:human#size","options":["medium"]},{"key":"dnd-2024:species:human#skillful","entries":["dnd-2024:skill:perception"]},{"key":"dnd-2024:species:human#versatile","entries":["dnd-2024:feat:skilled"]},{"key":"create#languages","entries":["dnd-2024:language:common-sign-language","dnd-2024:language:draconic"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"species","choices":[{"key":"dnd-2024:feat:skilled#skills-or-tools","entries":["dnd-2024:skill:arcana","dnd-2024:skill:history","dnd-2024:skill:stealth"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"abilities","choices":[{"key":"create#standard-array","assign":{"str":15,"dex":14,"con":13,"int":12,"wis":10,"cha":8}},{"key":"dnd-2024:background:soldier#ability-scores","assign":{"str":2,"con":1}}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"class","choices":[{"key":"dnd-2024:class:fighter#skills","entries":["dnd-2024:skill:acrobatics","dnd-2024:skill:insight"]},{"key":"dnd-2024:class:fighter#weapon-mastery-1","entries":["dnd-2024:weapon:battleaxe","dnd-2024:weapon:blowgun","dnd-2024:weapon:club"]},{"key":"dnd-2024:feature:fighter-fighting-style#fighting-style","entries":["dnd-2024:feat:archery"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"background","choices":[{"key":"dnd-2024:background:soldier#tool","entries":["dnd-2024:tool:dice"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"equipment","choices":[{"key":"dnd-2024:class:fighter#equipment","options":["a"]},{"key":"dnd-2024:background:soldier#equipment","options":["a"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"details","choices":[{"key":"create#alignment","options":["neutral"]}]}
mcp complete_character_workflow {"characterId":"<corin>"}
mcp start_character_workflow {"characterId":"<corin>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp complete_character_workflow {"characterId":"<corin>"}
mcp start_character_workflow {"characterId":"<corin>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#subclass","entries":["dnd-2024:subclass:champion"]}]}
mcp complete_character_workflow {"characterId":"<corin>"}
```

- **Level 4 brings `Skilled` a second time.** Three skills are chosen and locked, three more are open.

```steps player
signin
graphql { myCharacters { id name } }
keep web myCharacters "Corin Vale" id
goto /characters/<web>
click button "Level up"
see h1 "Level up"
see h2 "Class"
click button ="Next"
see h2 ="Hit Points"
click radio /^Average/
click button ="Next"
see h2 "Features"
click button /^Weapon Mastery 1 open/
click radio ="Dagger"
click radio ="Skilled"
text group "Skills or Tools" "3 of 6 chosen"
description checkbox "Arcana" /You chose this earlier, it stays/
disabled checkbox "Arcana"
checked checkbox "Arcana"
click checkbox "Nature"
text group "Skills or Tools" "4 of 6 chosen"
click checkbox "Medicine"
click checkbox "Medicine"
unchecked checkbox "Medicine"
axe main
shot second-time
settle
gone text /Could not save/
```

- **Another feat after all** leaves one pick too many. The player takes it away, and only the earlier ones stay. Then `Skilled` it is.

```steps player
click first button ="Change selection"
click radio ="Grappler"
text group "Skills or Tools" "4 of 3 chosen"
click checkbox "Nature"
gone group "Skills or Tools"
click button ="Next"
see h2 "Review"
settle
gone text /Could not save/
graphql query($id: ID!) { character(id: $id) { draft { state } } } variables {"id":"<web>"}
answer "dnd-2024:skill:arcana"
lacks "dnd-2024:skill:nature"
click in list "Steps" button /Features/
see h2 "Features"
click first button ="Fighter"
click first button ="Change selection"
click radio ="Skilled"
text group "Skills or Tools" "3 of 6 chosen"
click checkbox "Nature"
click checkbox "Religion"
click checkbox "Survival"
text group "Skills or Tools" "6 of 6 chosen"
click button ="Next"
see h2 "Review"
settle
reload
see h2 "Review"
shot review
click button "Finish"
see h1 "Corin Vale"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<web>"}
answer /skilled#skills-or-tools\W+entries\W+dnd-2024:skill:arcana\W+dnd-2024:skill:history\W+dnd-2024:skill:stealth\W+dnd-2024:skill:nature\W+dnd-2024:skill:religion\W+dnd-2024:skill:survival/
```

- **An agent takes it a third time** at level 6. It cannot exchange an earlier pick.

```steps player
mcp start_character_workflow {"characterId":"<corin>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp complete_character_workflow {"characterId":"<corin>"}
mcp start_character_workflow {"characterId":"<corin>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
refused "Earlier choices of a character do not change" mcp change_character_workflow_step {"characterId":"<corin>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#feat-6","entries":["dnd-2024:feat:skilled"]},{"key":"dnd-2024:feat:skilled#skills-or-tools","entries":["dnd-2024:skill:medicine","dnd-2024:skill:history","dnd-2024:skill:stealth","dnd-2024:skill:nature","dnd-2024:skill:religion","dnd-2024:skill:survival"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"features","choices":[{"key":"dnd-2024:class:fighter#feat-6","entries":["dnd-2024:feat:skilled"]}]}
mcp change_character_workflow_step {"characterId":"<corin>","stepId":"features","choices":[{"key":"dnd-2024:feat:skilled#skills-or-tools","entries":["dnd-2024:skill:arcana","dnd-2024:skill:history","dnd-2024:skill:stealth","dnd-2024:skill:nature","dnd-2024:skill:religion","dnd-2024:skill:survival","dnd-2024:skill:medicine"]}]}
```

- **The rest in the app,** on a phone, in dark and in German.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
size 390 844
goto /characters/<web>/workflow
see h2 "Merkmale"
text group "Fertigkeiten oder Werkzeuge" "7 von 9 gewählt"
description checkbox "Arkane Kunde" /Früher gewählt, das bleibt/
unscrolled main
scroll checkbox "Arkane Kunde"
shot third-time-phone
size 1440 900
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
goto /characters/<web>/workflow
see h2 "Features"
click checkbox "Deception"
click checkbox "Performance"
text group "Skills or Tools" "9 of 9 chosen"
click button ="Next"
see h2 "Review"
click button "Finish"
see h1 "Corin Vale"
shot sheet
reload
see h1 "Corin Vale"
graphql query($id: ID!) { character(id: $id) { draft { stepId } state } } variables {"id":"<web>"}
answer "dnd-2024:skill:performance"
answer /"draft": null/
```

- **A swap at the same level** takes away what an earlier pick pointed at. A warlock takes `Agonizing Blast` again and swaps `Eldritch Blast`, so
  both picks are new.

```steps player
mcp create_character {"ruleSystemId":"dnd-2024"}
keep ossa characterId
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"app.name","name":"Ossa Fell"}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"class","entries":[{"id":"dnd-2024:class:warlock"}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"background","entries":[{"id":"dnd-2024:background:soldier"}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"species","entries":[{"id":"dnd-2024:species:orc"}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"abilities","choices":[{"key":"create#ability-method","options":["standard-array"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"class","choices":[{"key":"dnd-2024:class:warlock#skills","entries":["dnd-2024:skill:arcana","dnd-2024:skill:deception"]},{"key":"dnd-2024:class:warlock#eldritch-invocations-1","entries":["dnd-2024:feature:warlock-armor-of-shadows"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"background","choices":[{"key":"dnd-2024:background:soldier#tool","entries":["dnd-2024:tool:dice"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"species","choices":[{"key":"create#languages","entries":["dnd-2024:language:common-sign-language","dnd-2024:language:draconic"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"abilities","choices":[{"key":"create#standard-array","assign":{"str":8,"dex":14,"con":13,"int":12,"wis":10,"cha":15}},{"key":"dnd-2024:background:soldier#ability-scores","assign":{"con":1,"dex":2}}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"equipment","choices":[{"key":"dnd-2024:class:warlock#equipment","options":["a"]},{"key":"dnd-2024:background:soldier#equipment","options":["a"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:eldritch-blast","dnd-2024:spell:poison-spray"]},{"key":"dnd-2024:class:warlock#prepared-spells-1","entries":["dnd-2024:spell:hex","dnd-2024:spell:charm-person"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"details","choices":[{"key":"create#alignment","options":["neutral"]}]}
mcp complete_character_workflow {"characterId":"<ossa>"}
mcp start_character_workflow {"characterId":"<ossa>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"features","choices":[{"key":"dnd-2024:class:warlock#eldritch-invocations-2","entries":["dnd-2024:feature:warlock-agonizing-blast","dnd-2024:feature:warlock-devils-sight"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"spells","choices":[{"key":"dnd-2024:feature:warlock-agonizing-blast#cantrip","entries":["dnd-2024:spell:eldritch-blast"]},{"key":"dnd-2024:class:warlock#prepared-spells-2","entries":["dnd-2024:spell:unseen-servant"]}]}
mcp complete_character_workflow {"characterId":"<ossa>"}
mcp start_character_workflow {"characterId":"<ossa>","workflowId":"level-up"}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"hit-points","choices":[{"key":"level-up#hit-points","options":["average"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"features","choices":[{"key":"dnd-2024:class:warlock#subclass","entries":["dnd-2024:subclass:fiend-patron"]},{"key":"dnd-2024:class:warlock#eldritch-invocations-1","entries":["dnd-2024:feature:warlock-agonizing-blast"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"spells","choices":[{"key":"dnd-2024:class:warlock#cantrips-1","entries":["dnd-2024:spell:chill-touch","dnd-2024:spell:poison-spray"]}]}
mcp change_character_workflow_step {"characterId":"<ossa>","stepId":"spells","choices":[{"key":"dnd-2024:feature:warlock-agonizing-blast#cantrip","entries":["dnd-2024:spell:chill-touch","dnd-2024:spell:poison-spray"]}]}
```

- **The swap is taken back in the app.** The earlier pick returns and is locked again, and only the new one is asked for.

```steps player
graphql { myCharacters { id name } }
keep fell myCharacters "Ossa Fell" id
goto /characters/<fell>/workflow
see h2 "Spells"
click checkbox "Chill Touch"
click checkbox "Eldritch Blast"
click radio "Misty Step"
see heading /Agonizing Blast 1 open/
checked in group /^Cantrip$/ checkbox "Eldritch Blast"
disabled in group /^Cantrip$/ checkbox "Eldritch Blast"
click in group /^Cantrip$/ checkbox "Chill Touch"
click in group /^Cantrip$/ checkbox "Poison Spray"
shot swap-taken-back
click button ="Next"
see h2 "Review"
click button "Finish"
see h1 "Ossa Fell"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<fell>"}
answer /agonizing-blast#cantrip\W+entries\W+dnd-2024:spell:eldritch-blast\W+dnd-2024:spell:poison-spray/
```

## Gotchas

- Input is saved a moment after it stops, and `Next` saves at once. So go on before you look at what is stored.
- The level-up shows all picks of the feat in one list, also those of its first time.
- Not driven: a feat whose choices are asked once for each time, such as `Ability Score Improvement`.
