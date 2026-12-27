import { BookOpen, Eye, Mail, Moon, Pencil, Skull, Sparkles, User } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { ControlSize } from '../../src/components/core/control-size';
import { Tone } from '../../src/components/core/tone';
import { CoverColor, coverColors } from '../../src/components/data-display/cover-color';
import { Checkbox } from '../../src/components/forms/checkbox';
import { ChoiceCard, ChoiceCardGroup } from '../../src/components/forms/choice-card';
import { ChoiceCheckCard } from '../../src/components/forms/choice-check-card';
import { ColorSwatchPicker } from '../../src/components/forms/color-swatch-picker';
import { Combobox, type ComboboxOption } from '../../src/components/forms/combobox';
import { initialCrop } from '../../src/components/forms/crop-area';
import { Field } from '../../src/components/forms/field';
import { ImageCropper } from '../../src/components/forms/image-cropper';
import { ImagePicker } from '../../src/components/forms/image-picker';
import { Input } from '../../src/components/forms/input';
import { LevelStepper } from '../../src/components/forms/level-stepper';
import { MarkdownField } from '../../src/components/forms/markdown-field';
import { markdownReferenceCompletion } from '../../src/components/forms/markdown-reference-completion';
import { NumberInput } from '../../src/components/forms/number-input';
import { RadioGroup, RadioGroupItem } from '../../src/components/forms/radio-group';
import { SearchInput } from '../../src/components/forms/search-input';
import { SegmentedControl } from '../../src/components/forms/segmented-control';
import { Select } from '../../src/components/forms/select';
import { Switch } from '../../src/components/forms/switch';
import { TagInput } from '../../src/components/forms/tag-input';
import { Textarea } from '../../src/components/forms/textarea';
import { ToggleChip, ToggleChipGroup, ToggleChipGroupItem } from '../../src/components/forms/toggle-chip';
import { ToggleTile } from '../../src/components/forms/toggle-tile';
import { Example, ExampleTitle, Grid, NarrowCards, Row, Section, SectionTitle, Stack } from '../showcase.styled';

const rarities = [
  { value: 'common', label: 'Common' },
  { value: 'uncommon', label: 'Uncommon' },
  { value: 'rare', label: 'Rare' },
  {
    label: 'Magic',
    options: [
      { value: 'very-rare', label: 'Very Rare' },
      { value: 'legendary', label: 'Legendary' },
      { value: 'artifact', label: 'Artifact', disabled: true },
    ],
  },
];

const initialTargets: ComboboxOption[] = [
  { value: 'goblin', label: 'Goblin', group: 'Monsters', icon: <Skull aria-hidden /> },
  { value: 'bandit', label: 'Bandit', group: 'Monsters', icon: <Skull aria-hidden /> },
  { value: 'owlbear', label: 'Owlbear', group: 'Monsters', icon: <Skull aria-hidden /> },
  {
    value: 'mira',
    label: 'Mira',
    description: 'Innkeeper',
    group: 'NPCs',
    keywords: ['innkeeper'],
    icon: <User aria-hidden />,
  },
  { value: 'thorn', label: 'Thorn', description: 'Ranger', group: 'NPCs', icon: <User aria-hidden /> },
];

const references = ['Adria', 'Port Lantern', 'Ember Dart'].map((label) => ({
  label,
  detail: 'Entry',
  insert: `[${label}](#${label})`,
}));

const referenceCompletion = markdownReferenceCompletion({
  listLabel: 'References',
  search: (query) => references.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase())),
});

export function FormsSection() {
  const [isDrowsy, setIsDrowsy] = useState(false);
  const [weariness, setWeariness] = useState(0);
  const [aliases, setAliases] = useState<string[]>(['Adri', 'The Captain']);
  const [color, setColor] = useState<CoverColor>(CoverColor.Indigo);
  const [preview, setPreview] = useState<string | null>(null);
  const [crop, setCrop] = useState(initialCrop);
  const [name, setName] = useState('');
  const [lore, setLore] = useState(
    '## Aerthos\n\nA world of **floating islands** held by old *wyrm magic*.\n\n- Seven sky kingdoms\n- One drowned continent',
  );
  const [rarity, setRarity] = useState<string>();
  const [targets, setTargets] = useState(initialTargets);
  const [target, setTarget] = useState<string | null>('mira');
  const [hitPoints, setHitPoints] = useState<number | null>(12);
  const [mode, setMode] = useState('read');
  const [filters, setFilters] = useState(['spell']);

  return (
    <Section id="forms">
      <SectionTitle>Forms</SectionTitle>

      <Grid>
        <Example>
          <ExampleTitle>Field with Input</ExampleTitle>
          <Field label="Campaign Name" description="Players see this name." required>
            <Input
              name="campaign"
              autoComplete="off"
              placeholder="The Lost Mine…"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field label="Email" error="Enter an email address like dm@example.com.">
            <Input
              type="email"
              name="email"
              autoComplete="email"
              spellCheck={false}
              iconStart={<Mail />}
              defaultValue="dm@"
            />
          </Field>
          <Field label="Disabled" disabled>
            <Input defaultValue="Locked" />
          </Field>
        </Example>

        <Example>
          <ExampleTitle>Sizes</ExampleTitle>
          <Input aria-label="Small input" size={ControlSize.Small} placeholder="Small…" />
          <Input aria-label="Medium input" placeholder="Medium…" />
          <Input aria-label="Large input" size={ControlSize.Large} placeholder="Large…" />
          <SearchInput
            aria-label="Search the compendium"
            placeholder="Search the compendium…"
            clearLabel="Clear search"
          />
        </Example>

        <Example>
          <ExampleTitle>Textarea</ExampleTitle>
          <Field label="Session Notes" description="Grows with its content.">
            <Textarea autoResize placeholder="What happened tonight…" />
          </Field>
          <Field label="Secret" error="Keep it under 500 characters.">
            <Textarea minRows={2} defaultValue="The innkeeper is a doppelganger." />
          </Field>
        </Example>

        <Example>
          <ExampleTitle>Tag Input</ExampleTitle>
          <Field label="Aliases" description="Press Enter or a comma to add one.">
            <TagInput value={aliases} onChange={setAliases} removeLabel={(tag) => `Remove ${tag}`} maxCount={5} />
          </Field>
        </Example>

        <Example>
          <ExampleTitle>Markdown Field</ExampleTitle>
          <Field label="World Description" description="Write in Markdown, check it in the preview.">
            <MarkdownField
              value={lore}
              onChange={setLore}
              writeLabel="Write"
              previewLabel="Preview"
              modeLabel="Editor mode"
              emptyPreviewText="Nothing to preview"
              hint="Markdown supported"
              placeholder="What is this world about? Type @ or [[ for a reference."
              extensions={referenceCompletion}
            />
          </Field>
          <Field label="Pitch" error="Keep it under 2000 characters.">
            <MarkdownField
              value="A **sunken crown** waits below the bay."
              onChange={() => {}}
              writeLabel="Write"
              previewLabel="Preview"
              modeLabel="Editor mode"
              emptyPreviewText="Nothing to preview"
              minRows={2}
              invalid
            />
          </Field>
        </Example>
      </Grid>

      <Grid>
        <Example>
          <ExampleTitle>Select</ExampleTitle>
          <Field label="Rarity">
            <Select options={rarities} placeholder="Pick a rarity…" value={rarity} onValueChange={setRarity} />
          </Field>
          <Field label="Rarity (invalid)" error="Pick a rarity.">
            <Select options={rarities} placeholder="Pick a rarity…" />
          </Field>
          <Select aria-label="Disabled select" options={rarities} defaultValue="rare" disabled />
        </Example>

        <Example>
          <ExampleTitle>Combobox</ExampleTitle>
          <Field label="Target" description="Type to filter, or create a new NPC.">
            <Combobox
              options={targets}
              value={target}
              onValueChange={setTarget}
              placeholder="Pick a target…"
              searchPlaceholder="Search monsters and NPCs…"
              emptyText="Nothing found."
              onCreate={(query) => {
                const value = query.toLowerCase();
                setTargets((current) => [
                  ...current,
                  { value, label: query, group: 'NPCs', icon: <User aria-hidden /> },
                ]);
                setTarget(value);
              }}
              createLabel={(query) => `Create NPC “${query}”`}
            />
          </Field>
          <Combobox
            aria-label="Small combobox"
            size={ControlSize.Small}
            options={targets}
            placeholder="Small…"
            searchPlaceholder="Search…"
            emptyText="Nothing found."
          />
        </Example>

        <Example>
          <ExampleTitle>Number Input</ExampleTitle>
          <Field label="Hit Points" description="Arrow keys step, Page Up/Down step by 10.">
            <NumberInput
              value={hitPoints}
              onValueChange={setHitPoints}
              min={0}
              max={45}
              decrementLabel="Decrease hit points"
              incrementLabel="Increase hit points"
            />
          </Field>
          <NumberInput
            aria-label="Initiative"
            size={ControlSize.Small}
            defaultValue={3}
            decrementLabel="Decrease initiative"
            incrementLabel="Increase initiative"
          />
        </Example>
      </Grid>

      <Grid>
        <Example>
          <ExampleTitle>Checkbox</ExampleTitle>
          <Stack>
            <Checkbox label="Visible to players" defaultChecked />
            <Checkbox label="Secret" description="Only the DM sees this field." />
            <Checkbox label="Some selected" checked="indeterminate" />
            <Checkbox label="Disabled" disabled />
            <Checkbox label="Locked" description="Stays focusable." lockedReason="At most two of these." />
          </Stack>
        </Example>

        <Example>
          <ExampleTitle>Radio Group</ExampleTitle>
          <RadioGroup aria-label="Rule system" defaultValue="dnd">
            <RadioGroupItem value="dnd" label="D&D 2024" description="Rules from the 2024 Player’s Handbook." />
            <RadioGroupItem value="mausritter" label="Mausritter" />
            <RadioGroupItem value="other" label="Other" disabled />
          </RadioGroup>
        </Example>

        <Example>
          <ExampleTitle>Switch</ExampleTitle>
          <Stack>
            <Switch label="Notifications" defaultChecked />
            <Switch label="Compact" size={ControlSize.Small} />
            <Switch label="Disabled" disabled />
          </Stack>
        </Example>
      </Grid>

      <Example>
        <ExampleTitle>Segmented Control</ExampleTitle>
        <Row>
          <SegmentedControl
            aria-label="Mode"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: 'read', label: 'Read', icon: <Eye aria-hidden /> },
              { value: 'edit', label: 'Edit', icon: <Pencil aria-hidden /> },
            ]}
          />
          <SegmentedControl
            aria-label="Language"
            size={ControlSize.Small}
            defaultValue="en"
            options={[
              { value: 'en', label: 'EN' },
              { value: 'de', label: 'DE' },
              { value: 'fr', label: 'FR', disabled: true },
            ]}
          />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Toggle Chips</ExampleTitle>
        <Row>
          <ToggleChipGroup aria-label="Filter by kind" value={filters} onValueChange={setFilters}>
            <ToggleChipGroupItem value="spell" tone={Tone.Spell} icon={<Sparkles aria-hidden />}>
              Spells
            </ToggleChipGroupItem>
            <ToggleChipGroupItem value="monster" tone={Tone.Monster} icon={<Skull aria-hidden />}>
              Monsters
            </ToggleChipGroupItem>
            <ToggleChipGroupItem value="rule" tone={Tone.Rule} icon={<BookOpen aria-hidden />}>
              Rules
            </ToggleChipGroupItem>
            <ToggleChipGroupItem value="npc" tone={Tone.Npc} disabled>
              NPCs
            </ToggleChipGroupItem>
          </ToggleChipGroup>
          <ToggleChip defaultPressed>Only Mine</ToggleChip>
        </Row>
        <Row>
          <ToggleChipGroup type="single" aria-label="Show actions" defaultValue="all">
            <ToggleChipGroupItem value="all">All</ToggleChipGroupItem>
            <ToggleChipGroupItem value="attack">Attack</ToggleChipGroupItem>
            <ToggleChipGroupItem value="limited">Limited use</ToggleChipGroupItem>
          </ToggleChipGroup>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Toggle tiles</ExampleTitle>
        <NarrowCards>
          <ToggleTile icon={<Moon aria-hidden />} isPressed={isDrowsy} onPressedChange={setIsDrowsy}>
            Drowsy
          </ToggleTile>
          <ToggleTile
            icon={<Eye aria-hidden />}
            isPressed={weariness > 0}
            onPressedChange={(isPressed) => setWeariness(isPressed ? 1 : 0)}
            footer={
              <LevelStepper
                level={weariness}
                max={3}
                valueLabel={`Weary: level ${weariness} of 3`}
                lowerLabel="Lower Weary"
                raiseLabel="Raise Weary"
                onLevelChange={setWeariness}
              />
            }
          >
            Weary
          </ToggleTile>
        </NarrowCards>
      </Example>

      <Example>
        <ExampleTitle>Choice cards</ExampleTitle>
        <ChoiceCardGroup aria-label="World" defaultValue="own">
          <ChoiceCard value="own" title="Own world" description="Build your own setting" icon={<Sparkles />} />
          <ChoiceCard
            value="official"
            title="Official setting"
            description="Forgotten Realms, Eberron, …"
            icon={<BookOpen />}
          />
          <ChoiceCard value="planned" title="Mausritter" description="Planned" disabled />
          <ChoiceCard value="locked" title="Sealed world" lockedReason="Not open to this campaign." />
        </ChoiceCardGroup>
      </Example>

      <Example>
        <ExampleTitle>Choice cards for several picks</ExampleTitle>
        <ChoiceCardGroup aria-label="Gear, one of several" defaultValue="lantern">
          <ChoiceCard
            value="lantern"
            title="Hand lantern"
            facts="1 kg · 5 crowns"
            description="Burns for one night."
            note="You also get this from Warden."
            footer={<Button size={ControlSize.Small}>More about it</Button>}
          />
          <ChoiceCard value="rope" title="Rope" description="Twenty paces." />
        </ChoiceCardGroup>
        <Stack>
          <ChoiceCheckCard title="Grapnel" description="Three iron hooks." defaultChecked />
          <ChoiceCheckCard title="Spyglass" description="Brass, with a cracked lens." />
          <ChoiceCheckCard title="Guild coat" lockedReason="You already have this from Everyone who joins." />
          <ChoiceCheckCard title="Tinderbox" disabled />
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Colour swatches and cover image</ExampleTitle>
        <Stack>
          <ColorSwatchPicker
            aria-label="Colour"
            value={color}
            options={coverColors.map((value) => ({ value, label: value }))}
            onValueChange={setColor}
          />
          <ImagePicker
            previewUrl={preview}
            chooseLabel="Choose image"
            replaceLabel="Replace image"
            removeLabel="Remove image"
            hint="PNG, JPEG or WebP, scaled to 1600 px"
            onSelect={(file) => setPreview(URL.createObjectURL(file))}
            onRemove={() => setPreview(null)}
            action={
              <Button size={ControlSize.Small} variant={ButtonVariant.Secondary}>
                Another action
              </Button>
            }
          />
          {preview && (
            <ImageCropper
              src={preview}
              value={crop}
              onChange={setCrop}
              zoomLabel="Zoom"
              horizontalLabel="Horizontal position"
              verticalLabel="Vertical position"
            />
          )}
        </Stack>
      </Example>
    </Section>
  );
}
