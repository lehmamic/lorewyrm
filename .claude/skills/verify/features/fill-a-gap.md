# Fill in a choice that a finished character never made

A new version of a rule system can ask a required choice that a finished character does not have. The sheet names what is missing at its top
and lets the player choose it there.

## Sub-features

- `gap-notice` names every missing choice with a button of its own, also for a finger, and is gone once nothing is missing.
- `gap-final` says in the dialog that the choice cannot be changed on the sheet afterwards, unless a rest allows it.
- `gap-stored` stores the choice without undo, and the server refuses a second change unless a rest allows it.

## How to get to it (user POV)

- The page of a finished character after its rule system was updated.
- The pencil `Choose <name of the choice>` where the sheet shows the choice, and the same command in the command bar.

## Driving it with verify.ts

Preconditions: none. The journey installs the invented rule system `tin-harbour` in two versions, the former one does not ask for the flag
and the night watch. It needs a launch where `tin-harbour` is not installed yet.

- **A character of the former version.**

```steps admin
http POST /admin/packages @tooling/verify/fixtures/plugins/tin-harbour-former
answer "\"status\": \"imported\""
```

```steps player
signin
click in navigation "Areas" link "My characters"
click button "Create character"
click in dialog "New character" combobox /Rule system/
click option "Tin Harbour (fixture)"
click in dialog "New character" button "Create character"
see h2 ="Name"
fill textbox "What is your character called?" "Wilma Tarn"
click button "Next"
see h2 "Boat"
click radio "Oak"
click button "Next"
see h2 "Review"
click button "Finish"
see h1 "Wilma Tarn"
gone status "Something is still to choose"
```

- **The next version** asks for more.

```steps admin
http POST /admin/packages @tooling/verify/fixtures/plugins/tin-harbour
answer "\"status\": \"imported\""
```

```steps player
graphql { myCharacters { id name } }
keep wilma myCharacters "Wilma Tarn" id
goto /characters/<wilma>
see in status "Something is still to choose" button ="Choose Flag"
see in status "Something is still to choose" button ="Choose Night watch"
gone in status "Something is still to choose" button "Choose Hull"
axe main
shot gap
touch on
size 390 844
tappable in status "Something is still to choose" button ="Choose Flag"
tappable in status "Something is still to choose" button ="Choose Night watch"
shot gap-phone
touch off
size 1440 900
```

- **Final or not.** Only the night watch can change at a rest.

```steps player
click in status "Something is still to choose" button ="Choose Night watch"
see dialog "Choose Night watch"
see in dialog text "Your new choice applies as soon as you save it."
gone in dialog text "You cannot change it on the sheet afterwards."
press "Escape"
gone dialog
click in status "Something is still to choose" button ="Choose Flag"
see in dialog text "You cannot change it on the sheet afterwards."
shot gap-dialog
click in dialog radio "Red pennant"
click in dialog button "Save"
see text ="Flag chosen"
gone button "Undo"
gone in status "Something is still to choose" button ="Choose Flag"
see in status "Something is still to choose" button ="Choose Night watch"
reload
see in status "Something is still to choose" button ="Choose Night watch"
gone in status "Something is still to choose" button ="Choose Flag"
graphql { character(id: "<wilma>") { state } }
answer /create#flag[^}]+red/
refused "cannot be changed after the character was created" graphql mutation { changeCharacterChoices(input: { id: "<wilma>", changes: [{ key: "create#flag", selection: "{\"options\":[\"blue\"]}" }] }) { errors { ... on Error { message } } } }
```

- **The former version is gone.** The published Studio can run neither of the two, so nothing keeps it.

```steps admin
signin
goto /admin/extensions/plugins/tin-harbour
text row /^1\.1\.0/ "Active"
gone row /^1\.0\.0/
```

## Gotchas

- `salt-ledger` asks such a choice too, but its former version is not in the repository.
- Not driven: a reader (component test) and a dead or retired character (no test), who see no notice.
