import { Dices, Heart, Map as MapIcon, Moon, Pencil, ScrollText, Shield, Sparkles, Swords, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Avatar } from '../../src/components/core/avatar';
import { Badge } from '../../src/components/core/badge';
import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { ControlSize } from '../../src/components/core/control-size';
import { IconButton } from '../../src/components/core/icon-button';
import { IconTile } from '../../src/components/core/icon-tile';
import { Tone } from '../../src/components/core/tone';
import { BookCover } from '../../src/components/data-display/book-cover';
import { BookCoverSize } from '../../src/components/data-display/book-cover-size';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../src/components/data-display/card';
import { CardVariant } from '../../src/components/data-display/card-variant';
import { Checklist } from '../../src/components/data-display/checklist';
import { ChecklistItemState } from '../../src/components/data-display/checklist-item-state';
import { ConditionMonitor } from '../../src/components/data-display/condition-monitor';
import { Cover } from '../../src/components/data-display/cover';
import { coverColors } from '../../src/components/data-display/cover-color';
import { CoverSize } from '../../src/components/data-display/cover-size';
import {
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
} from '../../src/components/data-display/description-list';
import { DescriptionListLayout } from '../../src/components/data-display/description-list-layout';
import { DicePool, type DicePoolDieData } from '../../src/components/data-display/dice-pool';
import { EmptyState } from '../../src/components/data-display/empty-state';
import { FlowGraph } from '../../src/components/data-display/flow-graph';
import { FlowGraphNodeTone } from '../../src/components/data-display/flow-graph-node-tone';
import { HintMark } from '../../src/components/data-display/hint-mark';
import { HitPointBar } from '../../src/components/data-display/hit-point-bar';
import { HitPointMeter } from '../../src/components/data-display/hit-point-meter';
import { MarkdownView } from '../../src/components/data-display/markdown-view';
import { MemberList, MemberRow } from '../../src/components/data-display/member-row';
import { Pips } from '../../src/components/data-display/pips';
import { ProficiencyLevel } from '../../src/components/data-display/proficiency-level';
import { ProficiencyMark } from '../../src/components/data-display/proficiency-mark';
import { Progress } from '../../src/components/data-display/progress';
import { ProgressSize } from '../../src/components/data-display/progress-size';
import { ReorderHandle, ReorderItem, ReorderList } from '../../src/components/data-display/reorder';
import { SlotGrid } from '../../src/components/data-display/slot-grid';
import { SortableList } from '../../src/components/data-display/sortable-list';
import { Stat } from '../../src/components/data-display/stat';
import { StatToggle } from '../../src/components/data-display/stat-toggle';
import { StatusMark } from '../../src/components/data-display/status-mark';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowAction,
} from '../../src/components/data-display/table';
import { Tag } from '../../src/components/data-display/tag';
import { SettingRow } from '../../src/components/layout/settings-layout';
import { Example, ExampleTitle, Grid, NarrowCards, Row, Section, SectionTitle, Stack } from '../showcase.styled';

const monsters = [
  { name: 'Goblin', type: 'Humanoid', challenge: '1/4', hitPoints: 7 },
  { name: 'Owlbear', type: 'Monstrosity', challenge: '3', hitPoints: 59 },
  { name: 'Young Green Dragon', type: 'Dragon', challenge: '8', hitPoints: 136 },
];

const initialConditions = ['Poisoned', 'Prone', 'Frightened'];

const storyNodes = [
  { id: 'road', label: 'The Old Road' },
  { id: 'camp', label: 'A Night at the Camp' },
  { id: 'ambush', label: 'Ambush in the Gorge' },
  { id: 'harbour', label: 'Arrival in Saltmarsh', description: 'Other plot', tone: FlowGraphNodeTone.External },
  { id: 'dream', label: 'A Strange Dream' },
];

const storyEdges = [
  { id: 'road-camp', source: 'road', target: 'camp', label: 'if they rest', ariaLabel: 'The Old Road to the camp' },
  {
    id: 'road-ambush',
    source: 'road',
    target: 'ambush',
    label: 'if they hurry',
    ariaLabel: 'The Old Road to the gorge',
  },
  { id: 'camp-ambush', source: 'camp', target: 'ambush', ariaLabel: 'The camp to the gorge' },
  { id: 'ambush-harbour', source: 'ambush', target: 'harbour', ariaLabel: 'The gorge to Saltmarsh' },
];

const pool = [6, 5, 5, 4, 3, 2, 1, 1].map((value) => ({ value, isHit: value >= 5 }));

const slots = [
  {
    id: 'paws',
    label: 'Paws',
    size: 2,
    usageLabel: '2 of 2',
    items: [{ id: 'axe', name: 'Heavy Weapon', size: 2 }],
  },
  {
    id: 'pack',
    label: 'Pack',
    size: 6,
    usageLabel: '2 of 6',
    items: [
      { id: 'torch', name: 'Torch', size: 1 },
      { id: 'rope', name: 'Rope', size: 1 },
    ],
  },
  {
    id: 'belt',
    label: 'Belt',
    size: 1,
    usageLabel: '2 of 1',
    items: [
      { id: 'knife', name: 'Knife', size: 1 },
      { id: 'flask', name: 'Flask', size: 1 },
    ],
  },
];

const markdownSample = [
  '## The Sunken Crown',
  '',
  'The heroes reach **Saltmarsh** after a *long* voyage. See the [harbour map](https://example.com).',
  '',
  '- Meet the harbour master',
  '- Find the `crown` fragment',
  '',
  '- [x] Session zero',
  '- [ ] First dive',
  '',
  '> The sea keeps what it takes.',
  '',
  '| NPC | Role |',
  '| --- | --- |',
  '| Mira | Innkeeper |',
].join('\n');

export function DataDisplaySection() {
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [selected, setSelected] = useState('Owlbear');
  const [usedSlots, setUsedSlots] = useState(1);
  const [dice, setDice] = useState<DicePoolDieData[]>([]);
  const [books, setBooks] = useState(['Sample Almanac', 'Sample Handbook', 'Sample Atlas']);
  const [conditions, setConditions] = useState(initialConditions);
  const [isInspired, setIsInspired] = useState(true);

  return (
    <Section id="data-display">
      <SectionTitle>Data Display</SectionTitle>

      <Example>
        <ExampleTitle>Cards</ExampleTitle>
        <Grid>
          <Card>
            <CardHeader>
              <CardTitle>Lost Mine of Phandelver</CardTitle>
              <CardDescription>Next session on Friday</CardDescription>
            </CardHeader>
            <CardContent>Four players, level 3. The party just reached Cragmaw Hideout.</CardContent>
            <CardFooter>
              <Badge tone={Tone.Success}>Active</Badge>
              <Badge>D&amp;D 2024</Badge>
            </CardFooter>
          </Card>
          <Card asChild variant={CardVariant.Interactive}>
            <a href="#data-display">
              <CardHeader>
                <Row>
                  <IconTile tone={Tone.World} icon={<MapIcon />} />
                  <CardTitle>Interactive Card</CardTitle>
                </Row>
                <CardDescription>The whole card is a link with hover and focus states.</CardDescription>
              </CardHeader>
            </a>
          </Card>
          <Card variant={CardVariant.Hero}>
            <CardHeader>
              <CardTitle>Hero Card</CardTitle>
              <CardDescription>Gradient border and soft glow for the lead item.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button variant={ButtonVariant.Primary} size={ControlSize.Small}>
                Continue Session
              </Button>
            </CardFooter>
          </Card>
        </Grid>
      </Example>

      <Example>
        <ExampleTitle>Table</ExampleTitle>
        <Table>
          <TableCaption>Click a row to select it.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead numeric>CR</TableHead>
              <TableHead numeric>HP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {monsters.map((monster) => (
              <TableRow key={monster.name} interactive selected={monster.name === selected}>
                <TableCell>
                  <Row>
                    <IconTile tone={Tone.Monster} icon={<Swords />} />
                    <TableRowAction aria-pressed={monster.name === selected} onClick={() => setSelected(monster.name)}>
                      {monster.name}
                    </TableRowAction>
                  </Row>
                </TableCell>
                <TableCell>{monster.type}</TableCell>
                <TableCell numeric>{monster.challenge}</TableCell>
                <TableCell numeric>{monster.hitPoints}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Example>

      <Example>
        <ExampleTitle>Stats and Progress</ExampleTitle>
        <Row>
          <Stat icon={<Shield aria-hidden />} label="Armor Class" value={17} />
          <Stat icon={<Heart aria-hidden />} label="Hit Points" value="38 / 52" hint="Temporary 5" />
          <Stat icon={<Sparkles aria-hidden />} label="Spell Slots" value={4} />
        </Row>
        <NarrowCards>
          <Stat
            label="Widerstandsfähigkeit gegen Unterströmungen"
            value={12}
            action={<IconButton label="Change resistance" tooltip={false} icon={<Pencil aria-hidden />} />}
          />
          <Stat
            label="Initiative"
            value="+5"
            hint="Changed by hand"
            action={<IconButton label="Change Initiative" tooltip={false} icon={<Pencil aria-hidden />} />}
          />
          <Stat label="Speed" value={9} />
          <StatToggle
            label="Heldenhafte Inspiration"
            shownLabel={<a href="#data-display">Heldenhafte Inspiration</a>}
            isPressed={isInspired}
            stateLabel={isInspired ? 'On' : 'Off'}
            onPressedChange={setIsInspired}
          />
          <StatToggle label="Lantern lit" isPressed stateLabel="On" />
          <Stat
            label="Readiness"
            value={
              <Button size={ControlSize.Small} iconStart={<Dices aria-hidden />} aria-label="Roll Readiness: 1d20+12">
                +12
              </Button>
            }
            hint={<HintMark short="A" label="Advantage" reason="You are alert." tone={Tone.Success} />}
            action={<IconButton label="Change Readiness" tooltip={false} icon={<Pencil aria-hidden />} />}
          />
        </NarrowCards>
        <Stack>
          <Progress value={62} label="Experience" valueLabel="6200 of 10000 XP" />
          <Progress value={38} max={52} label="Hit Points" tone={Tone.Success} size={ProgressSize.Small} />
          <Progress value={12} label="Danger" tone={Tone.Danger} size={ProgressSize.Small} />
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Hit Points and Pips</ExampleTitle>
        <Grid>
          <HitPointBar
            label="Hit Points"
            current={24}
            max={31}
            valueLabel="24 of 31, 5 temporary"
            temporary={{ points: 5, label: '+5 temporary' }}
          />
          <HitPointBar label="Hit Points" current={6} max={31} valueLabel="6 of 31" />
          <HitPointMeter label="Hit Points" current={24} max={31} temporary={12} valueLabel="24 of 31, 12 temporary" />
          <Pips
            label="Level 1"
            used={usedSlots}
            max={4}
            valueLabel={`${4 - usedSlots} of 4 left`}
            pipLabel={(position) => `Slot ${position}`}
            onUsedChange={setUsedSlots}
          />
          <Pips label="Rage" used={1} max={3} valueLabel="2 of 3 left" pipLabel={(position) => `Use ${position}`} />
        </Grid>
      </Example>

      <Example>
        <ExampleTitle>Proficiency Mark</ExampleTitle>
        <Row>
          <ProficiencyMark level={ProficiencyLevel.None} label="Not proficient" />
          <ProficiencyMark level={ProficiencyLevel.Half} label="Half proficiency" />
          <ProficiencyMark level={ProficiencyLevel.Proficient} label="Proficient" />
          <ProficiencyMark level={ProficiencyLevel.Expertise} label="Expertise" />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Hint Mark</ExampleTitle>
        <Row>
          <HintMark short="A" label="Advantage" reason="The familiar helps." tone={Tone.Success} />
          <HintMark short="D" label="Disadvantage" reason="No training with the armor." tone={Tone.Warning} />
          <HintMark short="X" label="Impossible" reason="No spells in armor without training." tone={Tone.Danger} />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Condition Monitor, Slot Grid and Dice Pool</ExampleTitle>
        <Grid>
          <ConditionMonitor label="Physical" value={3} max={10} valueLabel="3 of 10" />
          <ConditionMonitor label="Stun" value={0} max={9} valueLabel="0 of 9" />
          <DicePool
            label="Firearms"
            count={pool.length}
            countLabel="8 dice"
            rollLabel="Roll"
            onRoll={() => setDice(pool)}
            dice={dice}
            resultLabel={dice.length > 0 ? '3 hits' : undefined}
          />
        </Grid>
        <SlotGrid label="Inventory" slots={slots} />
      </Example>

      <Example>
        <ExampleTitle>Flow Graph</ExampleTitle>
        <FlowGraph
          label="Storyline"
          nodes={storyNodes}
          edges={storyEdges}
          selectedEdgeId={selectedEdge}
          onSelectEdge={setSelectedEdge}
          onConnect={() => undefined}
          texts={{
            zoomIn: 'Zoom in',
            zoomOut: 'Zoom out',
            fitView: 'Show all',
            nodeHint: 'Press Enter to open the scene.',
            edgeHint: 'Press Enter to edit the transition.',
            connectFrom: 'Drag to the next scene',
            connectTo: 'Drop a transition here',
          }}
        />
      </Example>

      <Example>
        <ExampleTitle>Members</ExampleTitle>
        <Card>
          <MemberList aria-label="Members">
            <MemberRow
              name="Mira Stonehand"
              detail="mira@example.com"
              badges={<Badge tone={Tone.Success}>Accepted</Badge>}
              controls={<IconButton label="Remove Mira Stonehand" icon={<Trash2 aria-hidden />} />}
            />
            <MemberRow
              name="bram@example.com"
              detail="Invited as player"
              badges={<Badge tone={Tone.Warning}>Open</Badge>}
            />
            <MemberRow name="Nadia Vell" detail="nadia@example.com">
              <Row>
                <Avatar name="Aria Thorn" alt="" />
                <a href="#characters">Aria Thorn</a>
              </Row>
            </MemberRow>
          </MemberList>
        </Card>
      </Example>

      <Example>
        <ExampleTitle>Description List</ExampleTitle>
        <DescriptionList>
          <DescriptionItem>
            <DescriptionTerm>Armor Class</DescriptionTerm>
            <DescriptionDetails>15 (leather, shield)</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Speed</DescriptionTerm>
            <DescriptionDetails>30 ft.</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Senses</DescriptionTerm>
            <DescriptionDetails>Darkvision 60 ft.</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Languages</DescriptionTerm>
            <DescriptionDetails>Common, Goblin</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
        <DescriptionList layout={DescriptionListLayout.Inline}>
          <DescriptionItem>
            <DescriptionTerm>System</DescriptionTerm>
            <DescriptionDetails>D&amp;D 2024</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Game Master</DescriptionTerm>
            <DescriptionDetails>Mira Stonehand</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
        <DescriptionList layout={DescriptionListLayout.Rows}>
          <DescriptionItem>
            <DescriptionTerm>
              <a href="#data-display">Dusk sight</a>
            </DescriptionTerm>
            <DescriptionDetails>60 ft.</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Passive watchfulness</DescriptionTerm>
            <DescriptionDetails>12</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
        <DescriptionList layout={DescriptionListLayout.Beside}>
          <DescriptionItem>
            <DescriptionTerm>
              <a href="#data-display">Dusk sight</a>
            </DescriptionTerm>
            <DescriptionDetails>60 ft.</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>Passive watchfulness</DescriptionTerm>
            <DescriptionDetails>12</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </Example>

      <Example>
        <ExampleTitle>Tags</ExampleTitle>
        <Row>
          {conditions.map((condition) => (
            <Tag
              key={condition}
              tone={Tone.Rule}
              onRemove={() => setConditions((current) => current.filter((item) => item !== condition))}
              removeLabel={`Remove ${condition}`}
            >
              {condition}
            </Tag>
          ))}
          <Tag>Humanoid</Tag>
          <Tag tone={Tone.Spell} icon={<Sparkles aria-hidden />}>
            Concentration
          </Tag>
          {conditions.length < initialConditions.length && (
            <Button
              size={ControlSize.ExtraSmall}
              variant={ButtonVariant.Ghost}
              onClick={() => setConditions(initialConditions)}
            >
              Reset
            </Button>
          )}
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Status Marks</ExampleTitle>
        <Row>
          <StatusMark
            tone={Tone.Warning}
            icon={<Moon aria-hidden />}
            actionLabel="Details of Drowsy 2"
            onClick={() => undefined}
          >
            Drowsy 2
          </StatusMark>
          <StatusMark tone={Tone.Warning} icon={<Sparkles aria-hidden />}>
            Dazzled
          </StatusMark>
          <StatusMark
            tone={Tone.Warning}
            icon={<Moon aria-hidden />}
            actionLabel="Details of Weary 1"
            onClick={() => undefined}
            removeLabel="Remove Weary 1"
            onRemove={() => undefined}
          >
            Weary 1
          </StatusMark>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Empty State</ExampleTitle>
        <EmptyState
          icon={<ScrollText />}
          title="No Session Logs Yet"
          description="Write down what happened after each session so players can catch up."
          action={<Button variant={ButtonVariant.Primary}>Write First Log</Button>}
        />
      </Example>

      <Example>
        <ExampleTitle>Covers</ExampleTitle>
        <Cover color={coverColors[6]} size={CoverSize.Banner}>
          <strong>The Sunken Crown</strong>
          <span>Aerthos · D&amp;D 5.5e (2024)</span>
        </Cover>
        <Grid>
          {coverColors.map((color) => (
            <Cover key={color} color={color}>
              <span>{color}</span>
            </Cover>
          ))}
        </Grid>
        <Row>
          {coverColors.map((color) => (
            <Cover key={color} color={color} size={CoverSize.Dot} />
          ))}
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Book covers</ExampleTitle>
        <Grid>
          {coverColors.map((color) => (
            <BookCover key={color} color={color} title="The Collected Tides of Port Ember" />
          ))}
        </Grid>
        <Row>
          {coverColors.map((color) => (
            <BookCover key={color} color={color} title="The Tide Atlas" size={BookCoverSize.Thumbnail} />
          ))}
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Checklist</ExampleTitle>
        <Checklist
          aria-label="Next steps"
          items={[
            { id: 'pitch', title: 'Add a pitch', state: ChecklistItemState.Done, stateLabel: 'done' },
            {
              id: 'cover',
              title: 'Add a cover image',
              state: ChecklistItemState.Open,
              stateLabel: 'open',
              action: <Button size={ControlSize.Small}>Add</Button>,
            },
            {
              id: 'invite',
              title: 'Invite players',
              description: 'Coming with invitations',
              state: ChecklistItemState.Planned,
              stateLabel: 'coming soon',
            },
          ]}
        />
      </Example>

      <Example>
        <ExampleTitle>
          Reorder handle (drag, arrow keys or the menu, also with touch). An item may take several rows.
        </ExampleTitle>
        <ReorderList>
          {books.map((book, position) =>
            (position === 0 ? [1, 2] : [1]).map((copy) => (
              <ReorderItem key={`${book}-${copy}`} id={book}>
                <div>
                  {copy === 1 && (
                    <ReorderHandle
                      id={book}
                      label={`Move ${book}`}
                      dragLabel={book}
                      dragNote={position === 0 ? '2 copies' : undefined}
                      position={position}
                      count={books.length}
                      menuLabels={{
                        top: 'Move to the top',
                        up: 'Move up',
                        down: 'Move down',
                        bottom: 'Move to the bottom',
                      }}
                      announcement={(place) => `${book} moved to position ${place} of ${books.length}`}
                      onMove={(toIndex) =>
                        setBooks((current) => current.filter((other) => other !== book).toSpliced(toIndex, 0, book))
                      }
                    />
                  )}
                  <span>{book}</span>
                </div>
              </ReorderItem>
            )),
          )}
        </ReorderList>
      </Example>

      <Example>
        <ExampleTitle>Sortable List (drag or move with the buttons)</ExampleTitle>
        <SortableList
          label="Books"
          items={books.map((book) => ({ id: book, label: book, content: <SettingRow label={book} /> }))}
          onMove={(id, toIndex) =>
            setBooks((current) => current.filter((book) => book !== id).toSpliced(toIndex, 0, id))
          }
          moveUpLabel={(book) => `Move ${book} up`}
          moveDownLabel={(book) => `Move ${book} down`}
          moveAnnouncement={(book, position, count) => `${book} moved to position ${position} of ${count}`}
        />
      </Example>

      <Example>
        <ExampleTitle>Markdown View</ExampleTitle>
        <MarkdownView>{markdownSample}</MarkdownView>
      </Example>
    </Section>
  );
}
