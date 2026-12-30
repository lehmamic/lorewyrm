# Pick an option several times

Some rule systems let a character take the same thing again, each time with choices of its own. The player picks it once more in the same
list and takes back exactly the one that is unchecked, in the creation and at a level-up.

## Sub-features

- `twice-pick` offers a further card for an option that the rule system lets the player pick again, up to its limit.
- `twice-own` keeps the own choices of each pick apart.
- `twice-back` takes back one pick and leaves the choices of the other as they are.
- `twice-once` offers no further card for any other option.
- `twice-level` takes the same option for both new picks of a level-up and takes back one pick of an earlier level.
- `twice-agent` lets an agent pick and take back in the same way, and refuses what cannot be picked again.

## How to get to it (user POV)

- A step with choices of the creation or of a level-up of a rule system that allows it.
- An agent changes the same step.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `charm-loom`: a weaver may tie an Echo twice and a Kindle three times.

- **Two echoes and two pearls in the creation,** each with a choice of its own.

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/charm-loom
answer /"status": "(imported|unchanged)"/
```

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Charm Loom (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Ilva Reed"
click button "Next"
see h2 "Calling"
click radio "Weaver"
see region "Weaver"
click button "Next"
see h2 "Charms"
gone checkbox "Echo (2)"
click checkbox ="Echo"
unchecked checkbox "Echo (2)"
description checkbox "Echo (2)" "Choose this once more"
shot further-card
click checkbox "Echo (2)"
checked checkbox "Echo (2)"
gone checkbox "Echo (3)"
click checkbox ="Lantern"
gone checkbox "Lantern (2)"
click checkbox ="Glass pearl"
click checkbox "Glass pearl (2)"
click in group ="Color of the pearl" radio "Amber"
click in group "Color of the pearl (2)" radio "Jade"
click in group ="Skill of the echo" radio "Singing"
click in group "Skill of the echo (2)" radio "Climbing"
description checkbox ="Echo" /Singing/
description checkbox "Echo (2)" "Climbing"
axe main
shot both-picked
```

- **One pick goes,** the other keeps its choice, also after a reload.

```steps player
click checkbox ="Echo"
checked checkbox ="Echo"
unchecked checkbox "Echo (2)"
checked in group ="Skill of the echo" radio "Climbing"
gone group "Skill of the echo (2)"
click checkbox ="Glass pearl"
checked in group ="Color of the pearl" radio "Jade"
gone group "Color of the pearl (2)"
settle
reload
see h2 "Charms"
checked checkbox ="Echo"
unchecked checkbox "Echo (2)"
click button ="Echo"
checked in group ="Skill of the echo" radio "Climbing"
shot one-left
click checkbox "Echo (2)"
unchecked in group "Skill of the echo (2)" radio "Climbing"
click in group "Skill of the echo (2)" radio "Listening"
click checkbox "Small bell"
click button "Next"
see h2 "Review"
shot review
click button "Finish"
see h1 "Ilva Reed"
text region ="Charms" "Echo (Climbing), Echo (Listening), Lantern"
shot sheet
graphql { myCharacters { id name } }
keep ilva myCharacters "Ilva Reed" id
```

- **Both new picks of level 2 are the same charm,** and one of them goes again.

```steps player
click button "Level up"
see h1 "Level up"
see h2 "Charms"
checked checkbox "Echo (2)"
click checkbox ="Kindle"
click checkbox "Kindle (2)"
checked checkbox "Kindle (2)"
click in group ="Color of the spark" radio "Gold"
click in group "Color of the spark (2)" radio "Violet"
shot level-two
click checkbox ="Kindle"
checked in group ="Color of the spark" radio "Violet"
gone group "Color of the spark (2)"
click checkbox "Kindle (2)"
click in group "Color of the spark (2)" radio "White"
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Ilva Reed"
text region ="Charms" "Echo (Climbing), Echo (Listening), Lantern, Kindle (Violet), Kindle (White)"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<ilva>"}
answer /kindle#color-charms-2@2/
answer /echo#skill@2/
```

- **At level 3 one echo of level 1 goes.** The other one keeps its skill, the review names what was swapped.

```steps player
click button "Level up"
see h1 "Level up"
see h2 "Charms"
click checkbox ="Echo"
checked checkbox ="Echo"
unchecked checkbox "Echo (2)"
click checkbox ="Mist"
click checkbox ="Ward"
settle
reload
see h2 "Charms"
checked checkbox ="Echo"
gone checkbox "Echo (2)"
shot echo-gone
click button "Next"
see h2 "Review"
shot review-level
click button "Finish"
see h1 "Ilva Reed"
text region ="Charms" "Echo (Listening), Lantern, Mist"
graphql query($id: ID!) { character(id: $id) { state } } variables {"id":"<ilva>"}
answer /echo#skill/
lacks /echo#skill@2/
```

- **An agent** picks twice, is refused a second lantern, and takes one pick back.

```steps player
mcp create_character {"ruleSystemId":"charm-loom"}
keep orrin characterId
mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"app.name","name":"Orrin Tale"}
mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"calling","entries":[{"id":"charm-loom:calling:weaver"}]}
refused "taken only once" mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"charms","choices":[{"key":"charm-loom:calling:weaver#charms-1","entries":["charm-loom:charm:lantern","charm-loom:charm:lantern"]}]}
mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"charms","choices":[{"key":"charm-loom:calling:weaver#charms-1","entries":["charm-loom:charm:echo","charm-loom:charm:echo"]}]}
mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"charms","choices":[{"key":"charm-loom:charm:echo#skill","entries":["charm-loom:skill:singing"]},{"key":"charm-loom:charm:echo#skill@2","entries":["charm-loom:skill:climbing"]}]}
mcp get_character_workflow_step {"characterId":"<orrin>","stepId":"charms"}
answer "echo#skill@2"
mcp change_character_workflow_step {"characterId":"<orrin>","stepId":"charms","choices":[{"key":"charm-loom:calling:weaver#charms-1","entries":["charm-loom:charm:echo"]}]}
mcp get_character_workflow_step {"characterId":"<orrin>","stepId":"charms"}
lacks "echo#skill@2"
```

- **Phone, German and dark.**

```steps player
graphql { myCharacters { id name } }
keep web myCharacters "Orrin Tale" id
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
touch on
size 390 844
goto /characters/<web>/workflow
see checkbox ="Echo"
description checkbox "Echo (2)" "Noch einmal wählen"
unscrolled main
shot phone-german
touch off
size 1440 900
goto /settings/appearance
click radio "System"
click combobox "Sprache"
click option "English"
see h1 "Settings"
```

## Gotchas

- An agent that names an option once less takes back its last pick, only the app knows which card was unchecked.
- Not driven: the dialog that changes choices at a rest, it shows the same cards.
