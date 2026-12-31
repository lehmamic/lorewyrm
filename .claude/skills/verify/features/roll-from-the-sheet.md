# Roll abilities, saving throws, skills and cards from the sheet

A player rolls an ability, a saving throw, a skill and the initiative from the character sheet with the button of an attack. Which value has a roll
says the rule system. A value without one stays text.

## Sub-features

- `value-roll-ability` rolls an ability, its saving throw and its skills from the ability block.
- `value-roll-card` rolls from a card, in a section and in the head of the sheet.
- `value-roll-result` names the roll and shows every die, the dice with their bonus and the total, also with a negative bonus.
- `value-roll-circumstance` marks advantage and disadvantage with their reason and strikes the die that does not count.
- `value-roll-impossible` offers no roll and keeps the value of an ability readable.
- `value-roll-by-hand` rolls with a value changed by hand, also after a reload.
- `value-roll-size` writes the bonus as large as the value of a card beside it, a two-digit one on one line.
- `value-roll-two-targets` rolls from the button of a card and changes it from the rest of the card.
- `value-roll-read-only` shows who may not change the character the values as text.
- `value-roll-operation` works by keyboard and finger, in every width, in German and dark, and on a retired character.

## How to get to it (user POV)

- `My characters`, then the name of a character whose rule system names rolls for its values. In a campaign: `Characters`, then the name.
- The side panel of a fighter and the side tools show the same sheet.

## Driving it with verify.ts

Preconditions: none. It installs the invented rule system `lantern-guild` and creates one character of the player.

- **Install the rule system.**

```steps admin
http POST /admin/packages @src/packages/plugin-api/fixtures/plugins/lantern-guild
answer /"status": "(imported|updated|unchanged)"/
```

- **A character** whose abilities stand below, above and far above nothing: a bonus of +3, of -2 and of +10.

```steps player
signin
size 1440 900
graphql mutation { startOwnCharacter(input: { ruleSystemId: "lantern-guild" }) { character { id } errors { ... on Error { message } } } }
keep brina startOwnCharacter character id
graphql mutation($state: String!) { saveCharacterDraft(input: { id: "<brina>", stepId: "review", state: $state, name: "Brina Tallow" }) { errors { ... on Error { message } } } } variables {"state":"{\"systemId\":\"lantern-guild\",\"level\":1,\"values\":{\"nerve\":1,\"wit\":1,\"voice\":1,\"lamp\":5,\"rope\":0,\"song\":12},\"choices\":{},\"entries\":[{\"id\":\"lantern-guild:path:warden\"}]}"}
graphql mutation { completeCharacterWorkflow(input: { id: "<brina>", locale: "en" }) { errors { ... on Error { message } } } }
answer /"errors":\s*null/
```

- **Where there is a button.** Abilities, saving throws, skills and the cards that name a roll. Passive values, other cards, a skill and an ability that are not possible have none.

```steps player
goto /characters/<brina>
see h1 "Brina Tallow"
see in group ="Lamp" button ="Roll Lamp check: 1d20+3"
see in group ="Lamp" button ="Roll Lamp saving throw: 2d20kh1+5"
see in group ="Lamp" button ="Roll Wick reading: 1d20+3"
see in group ="Ropework" button ="Roll Ropework check: 2d20kl1-2"
see in group ="Ropework" button ="Roll Ropework saving throw: 1d20-2"
see in group ="Watch song" button ="Roll Watch song saving throw: 1d20+12"
see in group ="Watch song" button ="Roll Calling the hours: 2d20kl1+10"
see in region "Gifts" button ="Roll Readiness: 2d20kh1+2"
see button ="Roll Signal horn: 1d20+3"
above button ="Roll Signal horn: 1d20+3" region "Drill"
aligned in region "Gifts" text ="11" in region "Gifts" button ="Roll Readiness: 2d20kh1+2"
gone button /^Roll Knot tying/
text group ="Ropework" /Knot tying.*—/
gone button /^Roll Watch song check/
text group ="Watch song" "+10"
gone button /^Roll Passive/
gone button /^Roll (Nerve|Wit|Voice)/
gone in region "Senses" button /^Roll /
max-height in region "Drill" listitem 28
style button ="Roll Lamp check: 1d20+3" font-size "26px"
style button ="Roll Signal horn: 1d20+3" font-size "26px"
style button ="Roll Wick reading: 1d20+3" font-size "12px"
settle
shot wide
axe main
```

- **The result** names the roll and shows the die, the bonus and the total. A negative bonus is subtracted. The card in the head of the sheet rolls too.

```steps player
settle
network
click button ="Roll Lamp check: 1d20+3"
see first text /Lamp check 1d20\+3: (4 · 1|5 · 2|6 · 3|7 · 4|8 · 5|9 · 6|10 · 7|11 · 8|12 · 9|13 · 10|14 · 11|15 · 12|16 · 13|17 · 14|18 · 15|19 · 16|20 · 17|21 · 18|22 · 19|23 · 20)(?!\d)/
click button ="Roll Ropework saving throw: 1d20-2"
see first text /Ropework saving throw 1d20-2: (-1 · 1|0 · 2|1 · 3|2 · 4|3 · 5|4 · 6|5 · 7|6 · 8|7 · 9|8 · 10|9 · 11|10 · 12|11 · 13|12 · 14|13 · 15|14 · 16|15 · 17|16 · 18|17 · 19|18 · 20)(?!\d)/
gone text /Lamp check 1d20\+3:/
shot negative-bonus
click button ="Roll Wick reading: 1d20+3"
see first text /Wick reading 1d20\+3: (4 · 1|5 · 2|6 · 3|7 · 4|8 · 5|9 · 6|10 · 7|11 · 8|12 · 9|13 · 10|14 · 11|15 · 12|16 · 13|17 · 14|18 · 15|19 · 16|20 · 17|21 · 18|22 · 19|23 · 20)(?!\d)/
click button ="Roll Watch song saving throw: 1d20+12"
see first text /Watch song saving throw 1d20\+12: (13 · 1|14 · 2|15 · 3|16 · 4|17 · 5|18 · 6|19 · 7|20 · 8|21 · 9|22 · 10|23 · 11|24 · 12|25 · 13|26 · 14|27 · 15|28 · 16|29 · 17|30 · 18|31 · 19|32 · 20)(?!\d)/
click button ="Roll Signal horn: 1d20+3"
see first text /Signal horn 1d20\+3: (4 · 1|5 · 2|6 · 3|7 · 4|8 · 5|9 · 6|10 · 7|11 · 8|12 · 9|13 · 10|14 · 11|15 · 12|16 · 13|17 · 14|18 · 15|19 · 16|20 · 17|21 · 18|22 · 19|23 · 20)(?!\d)/
network none
```

- **Advantage and disadvantage** on a saving throw, a skill, an ability and a card: two dice, the one that does not count is struck through.

```steps player
click button ="Roll Lamp saving throw: 2d20kh1+5"
see first text /Lamp saving throw 2d20kh1\+5: (6 · 1|7 · 2|8 · 3|9 · 4|10 · 5|11 · 6|12 · 7|13 · 8|14 · 9|15 · 10|16 · 11|17 · 12|18 · 13|19 · 14|20 · 15|21 · 16|22 · 17|23 · 18|24 · 19|25 · 20) \(\d+\), \d+, does not count/
style text /^\(\d+\)$/ text-decoration line-through
shot advantage
click button ="Roll Calling the hours: 2d20kl1+10"
see first text /Calling the hours 2d20kl1\+10: (11 · 1|12 · 2|13 · 3|14 · 4|15 · 5|16 · 6|17 · 7|18 · 8|19 · 9|20 · 10|21 · 11|22 · 12|23 · 13|24 · 14|25 · 15|26 · 16|27 · 17|28 · 18|29 · 19|30 · 20) \(\d+\), \d+, does not count/
style text /^\(\d+\)$/ text-decoration line-through
click button ="Roll Ropework check: 2d20kl1-2"
see first text /Ropework check 2d20kl1-2: (-1 · 1|0 · 2|1 · 3|2 · 4|3 · 5|4 · 6|5 · 7|6 · 8|7 · 9|8 · 10|9 · 11|10 · 12|11 · 13|12 · 14|13 · 15|14 · 16|15 · 17|16 · 18|17 · 19|18 · 20) \(\d+\), \d+, does not count/
style text /^\(\d+\)$/ text-decoration line-through
shot disadvantage
click button ="Roll Readiness: 2d20kh1+2"
see first text /Readiness 2d20kh1\+2: (3 · 1|4 · 2|5 · 3|6 · 4|7 · 5|8 · 6|9 · 7|10 · 8|11 · 9|12 · 10|13 · 11|14 · 12|15 · 13|16 · 14|17 · 15|18 · 16|19 · 17|20 · 18|21 · 19|22 · 20) \(\d+\), \d+, does not count/
style text /^\(\d+\)$/ text-decoration line-through
gone spinbutton "Readiness"
```

- **The marks** give their reason, also where there is no button.

```steps player
click in group ="Lamp" button ="Advantage: You know your own flame."
see dialog "Advantage"
press "Escape"
gone dialog "Advantage"
click in group ="Ropework" button ="Disadvantage: Your hands are stiff from the frost."
see dialog "Disadvantage"
press "Escape"
gone dialog "Disadvantage"
click in group ="Ropework" button ="Not possible: You have no rope left."
see dialog "Not possible"
shot impossible-reason
press "Escape"
gone dialog "Not possible"
click in group ="Watch song" button ="Not possible: Your voice is gone until dawn."
see dialog "Not possible"
press "Escape"
gone dialog "Not possible"
click in region "Gifts" button ="Advantage: You sleep with your boots on."
see dialog "Advantage"
gone spinbutton "Readiness"
press "Escape"
gone dialog "Advantage"
```

- **By keyboard,** with a visible focus.

```steps player
focus button ="Roll Wick reading: 1d20+3"
press "Shift+Tab"
press "Tab"
focused button ="Roll Wick reading: 1d20+3"
shot keyboard-focus
press "Enter"
see first text /Wick reading 1d20\+3: (4 · 1|5 · 2|6 · 3|7 · 4|8 · 5|9 · 6|10 · 7|11 · 8|12 · 9|13 · 10|14 · 11|15 · 12|16 · 13|17 · 14|18 · 15|19 · 16|20 · 17|21 · 18|22 · 19|23 · 20)(?!\d)/
focus button ="Roll Readiness: 2d20kh1+2"
press " "
see first text /Readiness 2d20kh1\+2: (3 · 1|4 · 2|5 · 3|6 · 4|7 · 5|8 · 6|9 · 7|10 · 8|11 · 9|12 · 10|13 · 11|14 · 12|15 · 13|16 · 14|17 · 15|18 · 16|19 · 17|20 · 18|21 · 19|22 · 20) \(\d+\), \d+, does not count/
gone spinbutton "Readiness"
```

- **The pencil changes and does not roll,** the name opens the rule, and the next roll uses the changed value, also after a reload.

```steps player
reload
see h1 "Brina Tallow"
click button ="Change Readiness"
see spinbutton "Readiness"
gone text /Readiness 2d20kh1/
fill spinbutton "Readiness" "12"
click button ="Save"
see button ="Roll Readiness: 2d20kh1+12"
text region "Gifts" "Changed by hand"
click button ="Change Lamp"
fill spinbutton "Lamp" "9"
click button ="Save"
see button ="Roll Lamp check: 1d20+7"
see button ="Roll Lamp saving throw: 2d20kh1+9"
see button ="Roll Wick reading: 1d20+7"
gone text /(Readiness|Lamp check|Lamp saving throw|Wick reading) [12]d20/
settle
reload
see h1 "Brina Tallow"
click button ="Roll Readiness: 2d20kh1+12"
see first text /Readiness 2d20kh1\+12: (13 · 1|14 · 2|15 · 3|16 · 4|17 · 5|18 · 6|19 · 7|20 · 8|21 · 9|22 · 10|23 · 11|24 · 12|25 · 13|26 · 14|27 · 15|28 · 16|29 · 17|30 · 18|31 · 19|32 · 20) \(\d+\), \d+, does not count/
gone spinbutton "Readiness"
click button ="Roll Lamp check: 1d20+7"
see first text /Lamp check 1d20\+7: (8 · 1|9 · 2|10 · 3|11 · 4|12 · 5|13 · 6|14 · 7|15 · 8|16 · 9|17 · 10|18 · 11|19 · 12|20 · 13|21 · 14|22 · 15|23 · 16|24 · 17|25 · 18|26 · 19|27 · 20)(?!\d)/
gone spinbutton "Lamp"
click button ="Roll Wick reading: 1d20+7"
see first text /Wick reading 1d20\+7: (8 · 1|9 · 2|10 · 3|11 · 4|12 · 5|13 · 6|14 · 7|15 · 8|16 · 9|17 · 10|18 · 11|19 · 12|20 · 13|21 · 14|22 · 15|23 · 16|24 · 17|25 · 18|26 · 19|27 · 20)(?!\d)/
graphql { myCharacters { name play } }
answer /readiness\\":\s*12/
answer /lamp\\":\s*9/
force-click in region "Gifts" text /Changed by hand/
see spinbutton "Readiness"
press "Escape"
gone spinbutton "Readiness"
click in region "Gifts" button ="Readiness"
see in complementary "Tool: Details" h2 "Readiness"
gone spinbutton "Readiness"
click in complementary "Tool: Details" button "Close"
gone complementary "Tool: Details"
shot changed-by-hand
```

- **Put back.** The card and the ability roll with the calculated value again.

```steps player
click button ="Change Lamp"
click button ="Use the calculated value"
see button ="Roll Lamp check: 1d20+3"
see button ="Roll Lamp saving throw: 2d20kh1+5"
settle
reload
see button ="Roll Lamp check: 1d20+3"
```

- **Medium width.** Nothing scrolls sideways, and with a mouse every row of an ability stays as low as a small control.

```steps player
size 900 900
page /characters/<brina>
unscrolled main
aligned in region "Gifts" text ="11" in region "Gifts" button ="Roll Readiness: 2d20kh1+12"
unscrolled button ="Roll Readiness: 2d20kh1+12"
unbroken button ="Roll Readiness: 2d20kh1+12"
style button ="Roll Readiness: 2d20kh1+12" font-size "26px"
style in region "Gifts" text ="11" font-size "26px"
uncut button ="Roll Calling the hours: 2d20kl1+10"
framed button ="Roll Readiness: 2d20kh1+12"
shot medium
max-height in region "Drill" listitem 28
axe main
size 1440 900
```

- **Phone.** A finger hits every button, also with a two-digit bonus and a mark. The pencil and the rest of the card still change the value and do not roll.

```steps player
size 390 844
touch on
page /characters/<brina>
unscrolled main
tappable button ="Roll Signal horn: 1d20+3"
tappable button ="Roll Readiness: 2d20kh1+12"
tappable button ="Roll Lamp check: 1d20+3"
tappable button ="Roll Lamp saving throw: 2d20kh1+5"
tappable button ="Roll Wick reading: 1d20+3"
tappable button ="Roll Watch song saving throw: 1d20+12"
tappable button ="Roll Calling the hours: 2d20kl1+10"
framed button ="Roll Readiness: 2d20kh1+12"
unbroken button ="Roll Readiness: 2d20kh1+12"
unscrolled button ="Roll Readiness: 2d20kh1+12"
uncut button ="Roll Calling the hours: 2d20kl1+10"
aligned in region "Gifts" text ="11" in region "Gifts" button ="Roll Readiness: 2d20kh1+12"
scroll region "Gifts"
shot phone-cards
scroll region "Drill"
shot phone-abilities
axe main
click button ="Change Readiness"
see spinbutton "Readiness"
gone text /Readiness 2d20kh1/
press "Escape"
gone spinbutton "Readiness"
force-click in region "Gifts" text /Changed by hand/
see spinbutton "Readiness"
press "Escape"
gone spinbutton "Readiness"
click button ="Change Lamp"
see spinbutton "Lamp"
press "Escape"
gone spinbutton "Lamp"
click button ="Roll Readiness: 2d20kh1+12"
see first text /Readiness 2d20kh1\+12: (13 · 1|14 · 2|15 · 3|16 · 4|17 · 5|18 · 6|19 · 7|20 · 8|21 · 9|22 · 10|23 · 11|24 · 12|25 · 13|26 · 14|27 · 15|28 · 16|29 · 17|30 · 18|31 · 19|32 · 20) \(\d+\), \d+, does not count/
gone spinbutton "Readiness"
shot phone-result
size 352 700
settle
unscrolled button ="Roll Readiness: 2d20kh1+12"
shot phone-narrow-cards
size 320 700
goto /characters/<brina>
see h1 "Brina Tallow"
unscrolled main
tappable button ="Roll Signal horn: 1d20+3"
tappable button ="Roll Readiness: 2d20kh1+12"
tappable button ="Roll Lamp check: 1d20+3"
tappable button ="Roll Calling the hours: 2d20kl1+10"
framed button ="Roll Readiness: 2d20kh1+12"
unbroken button ="Roll Readiness: 2d20kh1+12"
unscrolled button ="Roll Readiness: 2d20kh1+12"
uncut button ="Roll Calling the hours: 2d20kl1+10"
scroll region "Gifts"
shot phone-320-cards
scroll region "Drill"
shot phone-320-abilities
click button ="Change Readiness"
see spinbutton "Readiness"
press "Escape"
gone spinbutton "Readiness"
force-click in region "Gifts" text /Changed by hand/
see spinbutton "Readiness"
press "Escape"
gone spinbutton "Readiness"
touch off
size 1440 900
```

- **The page at 320 px,** with the navigation of the web app. The bar of the Studio has no room for it at this width.

```steps player on web
signin
size 320 700
touch on
page /characters/<brina>
unscrolled main
touch off
size 1440 900
```

- **German and dark,** also with a finger, where the buttons are larger. No word breaks.

```steps player
goto /settings/appearance
click radio "Dark"
click combobox "Language"
click option "Deutsch"
see h1 "Einstellungen"
settle
goto /characters/<brina>
see button ="Probe Lampe würfeln: 1W20+3"
see button ="Rettungswurf Lampe würfeln: 2W20kh1+5"
see button ="Dochtlesen würfeln: 1W20+3"
see button ="Bereitschaft würfeln: 2W20kh1+12"
click button ="Rettungswurf Lampe würfeln: 2W20kh1+5"
see first text /Rettungswurf Lampe 2W20kh1\+5: \d+ · \d+ \(\d+\)/
style text /^\(\d+\)$/ text-decoration line-through
max-height in region "Drill" listitem 28
shot german-dark
axe main
size 900 900
max-height in region "Drill" listitem 28
touch on
size 900 900
goto /characters/<brina>
see h1 "Brina Tallow"
unscrolled main
scroll group ="Lampe"
shot german-dark-medium
unbroken in group ="Lampe" text ="Rettungswurf"
size 390 844
goto /characters/<brina>
see h1 "Brina Tallow"
unscrolled main
scroll group ="Lampe"
shot german-dark-phone
unbroken in group ="Lampe" text ="Rettungswurf"
size 320 700
goto /characters/<brina>
see h1 "Brina Tallow"
unscrolled main
scroll group ="Lampe"
shot german-dark-320
unbroken in group ="Lampe" text ="Rettungswurf"
touch off
size 1440 900
goto /settings/appearance
click radio "Hell"
click combobox "Sprache"
click option "English"
see h1 "Settings"
settle
```

- **Retired.** The buttons stay and roll, nothing changes a value.

```steps player
goto /characters/<brina>
settle
click button "Actions for Brina Tallow"
press "ArrowDown"
press "ArrowRight"
see menuitemradio "Retired"
settle
press "End"
press "Enter"
gone menuitem "Status"
gone button "Change Readiness"
gone button "Change Lamp"
click button ="Roll Lamp check: 1d20+3"
see first text /Lamp check 1d20\+3: (4 · 1|5 · 2|6 · 3|7 · 4|8 · 5|9 · 6|10 · 7|11 · 8|12 · 9|13 · 10|14 · 11|15 · 12|16 · 13|17 · 14|18 · 15|19 · 16|20 · 17|21 · 18|22 · 19|23 · 20)(?!\d)/
click button ="Roll Readiness: 2d20kh1+12"
see first text /Readiness 2d20kh1\+12: (13 · 1|14 · 2|15 · 3|16 · 4|17 · 5|18 · 6|19 · 7|20 · 8|21 · 9|22 · 10|23 · 11|24 · 12|25 · 13|26 · 14|27 · 15|28 · 16|29 · 17|30 · 18|31 · 19|32 · 20) \(\d+\), \d+, does not count/
shot retired
axe main
```

## Gotchas

- The result stays for 8 seconds and the next roll replaces it, so `gone text` of an earlier result needs no wait.
- The pencil is smaller than a finger. On a card the whole rest of the card changes the value, so the journey taps the hint too.
- A die is random. A total is checked against every face of the die, which also proves a negative bonus.
- The card keeps the change by hand, only `Lamp` is put back, so the two-digit bonus stays for the narrow widths.
- `page` looks for the English navigation, so it runs only before the switch to German, and at 320 px only in the web app.
- Not driven: a roll in the side panel `Details`, which has no test either. Not driven, but tested: a roll the app cannot roll, such as
  `roll-under`, and a reference to a roll that does not exist.
