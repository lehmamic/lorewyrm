import { useLingui } from '@lingui/react/macro';
import { createRef, useCallback, useEffect, useMemo, useState } from 'react';

import {
  Alert,
  HeadingSize,
  MarkdownView,
  Spinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TabsVariant,
  Tone,
} from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@lorewyrm/plugin-api';

import { detailGroups, ownFields, ruleFields } from '../details/detail-groups';
import { useTextDrafts } from '../details/use-text-drafts';
import { QuietLinksProvider } from '../links/quiet-links-context';
import { HeaderLineHeading } from '../plugin-display/header-line.styled';
import { PluginDisplay } from '../plugin-display/plugin-display';
import { LoadStatus } from '../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { ActionFilterProvider } from './action-filter-context';
import { boundKey } from './bind-value';
import {
  SheetAttribution,
  SheetBelow,
  SheetBody,
  SheetColumns,
  SheetHeader,
  SheetMain,
  SheetPanel,
  SheetRoot,
  SheetSide,
  SheetStart,
  TabsScroller,
} from './character-sheet.styled';
import { useChoiceChanges } from './choice-changes-context';
import { DetailPanel } from './detail-panel';
import {
  type DetailsEditing,
  DetailsEditingProvider,
  SheetDetailGroupsProvider,
  useDetailsEditing,
} from './details-editing-context';
import { groupedResourceKeys, isEntryTable, splitLists } from './entry-table';
import { type ExtraGroup, ExtraGroupCommand, ExtraGroupSection } from './extra-group';
import { useIsLocked } from './features/list-picks';
import { LooseChoiceSection } from './features/loose-choice-section';
import { looseChoices } from './features/loose-choices';
import { SheetFeaturesProvider } from './features/sheet-features-context';
import { useSheetLists } from './features/use-sheet-lists';
import { CharacterSheetHead } from './header/character-sheet-head';
import { useHolding } from './holding/use-holding';
import { useHoldingTab } from './holding/use-holding-tab';
import { InventoryViewProvider } from './inventory-view-context';
import { MissingChoices } from './missing-choices';
import { type NoteCommand, NoteCommands } from './note-commands';
import { NotesEditingProvider } from './notes-context';
import { packOfSheet } from './preview-sections';
import { RestActions } from './rest-actions';
import { sheetColumnsWidth } from './sheet-columns-width';
import { type ShownDetails, shownFields, usedEntries } from './sheet-content';
import { arrangeSections, holdingTabId, openPanel, panelIds, sheetLayout, startTabId, withTab } from './sheet-layout';
import {
  earlierSectionId,
  lastNotesTab,
  type NotedSection,
  type SheetNotes,
  sheetWithNotes,
  shownNotes,
} from './sheet-notes';
import { useSheetPlay } from './sheet-play';
import { SheetSection, type SheetSectionLevel } from './sheet-section';
import { SectionRoot } from './sheet-section.styled';
import { type CharacterSheetData, needsRolls, useCharacterSheet } from './use-character-sheet';
import { sheetRootAttribute } from './use-focus-when-removed';
import { useIsNarrow } from './use-is-narrow';
import { useIsPrinting } from './use-is-printing';

export type CharacterSheetProps = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  stored?: CharacterSheetData | null;
  headingLevel?: SheetSectionLevel;
  activeTab?: string | null;
  onTabChange?: (tab: string | null) => void;
  actionFilter?: string | null;
  onActionFilterChange?: (filter: string | null) => void;
  featureFilter?: string | null;
  onFeatureFilterChange?: (filter: string | null) => void;
  entryFilter?: string | null;
  onEntryFilterChange?: (filter: string | null) => void;
  itemSearch?: string;
  onItemSearchChange?: (search: string) => void;
  itemFilter?: string | null;
  onItemFilterChange?: (filter: string | null) => void;
  sectionFilter?: string | null;
  onSectionFilterChange?: (filter: string | null) => void;
  onTabsShown?: (tabs: string[]) => void;
  // Opens the tab without a filter. With it, the sheet offers a command for each of its notes.
  onShowSection?: (tab: string) => void;
  extraGroup?: ExtraGroup | null;
};

const noSections: SheetSectionData[] = [];

const printedEditing: DetailsEditing = { kind: 'readOnly', aliases: [] };

function entriesOfValues(pack: PluginPack, data: CharacterSheetData | null): string[] {
  const bound = pack.sheet?.sections.flatMap(({ fields }) => fields.map(({ bind }) => boundKey(bind))) ?? [];
  const keys = new Set([...Object.keys({ ...data?.stats.values, ...data?.stats.resources }), ...bound]);
  return [...keys].flatMap((key) => pack.values?.[key]?.entry ?? []);
}

export function CharacterSheet({
  pack: wholePack,
  pluginId,
  character,
  stored,
  headingLevel = 2,
  activeTab,
  onTabChange,
  actionFilter,
  onActionFilterChange,
  featureFilter,
  onFeatureFilterChange,
  entryFilter,
  onEntryFilterChange,
  itemSearch,
  onItemSearchChange,
  itemFilter,
  onItemFilterChange,
  sectionFilter,
  onSectionFilterChange,
  onTabsShown,
  onShowSection,
  extraGroup = null,
}: CharacterSheetProps) {
  const { t } = useLingui();
  const pack = useMemo(() => packOfSheet(wholePack), [wholePack]);
  const [ownTab, setOwnTab] = useState<string | null>(null);
  const [ownFilter, setOwnFilter] = useState<string | null>(null);
  const filterState = useMemo(
    () =>
      onActionFilterChange
        ? { value: actionFilter ?? null, onChange: onActionFilterChange }
        : { value: ownFilter, onChange: setOwnFilter },
    [actionFilter, onActionFilterChange, ownFilter],
  );
  const [ownFeatureFilter, setOwnFeatureFilter] = useState<string | null>(null);
  const [ownEntryFilter, setOwnEntryFilter] = useState<string | null>(null);
  const [ownItemSearch, setOwnItemSearch] = useState('');
  const [ownItemFilter, setOwnItemFilter] = useState<string | null>(null);
  const inventoryView = useMemo(
    () => ({
      search: onItemSearchChange ? (itemSearch ?? '') : ownItemSearch,
      onSearchChange: onItemSearchChange ?? setOwnItemSearch,
      filter: onItemFilterChange ? (itemFilter ?? null) : ownItemFilter,
      onFilterChange: onItemFilterChange ?? setOwnItemFilter,
    }),
    [itemFilter, itemSearch, onItemFilterChange, onItemSearchChange, ownItemFilter, ownItemSearch],
  );
  const [ownSectionFilter, setOwnSectionFilter] = useState<string | null>(null);
  const editing = useDetailsEditing();
  const play = useSheetPlay();
  const notesEditing = useTextDrafts();
  const [isNarrow, rootRef] = useIsNarrow(sheetColumnsWidth);
  const isPrinting = useIsPrinting();
  const canEditNotes = play !== null;
  const openNotes = JSON.stringify([...notesEditing.drafts.keys()]);
  const notes = useMemo(
    (): SheetNotes => ({
      play: character.play,
      isEditor: canEditNotes,
      open: new Set(JSON.parse(openNotes) as string[]),
      labels: {
        notes: t`Notes`,
        earlierNotes: t`Earlier notes`,
        earlierGroup: (id) => t`Earlier group: ${id}`,
      },
    }),
    [canEditNotes, character.play, openNotes, t],
  );
  const screenSheet = useMemo(() => pack.sheet && sheetWithNotes(pack.sheet, notes), [notes, pack.sheet]);
  const printedSheet = useMemo(
    () => pack.sheet && sheetWithNotes(pack.sheet, { ...notes, isEditor: false, open: new Set() }),
    [notes, pack.sheet],
  );
  const sheet = isPrinting ? printedSheet : screenSheet;
  const groups = useMemo(() => detailGroups({ ...pack, sheet }, character), [character, pack, sheet]);
  const own = useMemo(() => ownFields(groups), [groups]);
  const rules = useMemo(() => ruleFields(groups), [groups]);
  const pencils = useMemo(
    () => new Map([...groups.keys()].map((sectionId) => [sectionId, createRef<HTMLSpanElement>()])),
    [groups],
  );
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const lists = useSheetLists(pack, character, find);
  const { changeable } = useChoiceChanges();
  const isLocked = useIsLocked();
  const data = useCharacterSheet(pluginId, character, needsRolls(pack.sheet?.sections ?? noSections), stored);
  const loadStatus = useLoadRuleEntries([
    ...usedEntries(character, data, pack.entryViews),
    ...entriesOfValues(pack, data),
  ]);
  const shownEditing = isPrinting ? printedEditing : editing;
  const detailsFor = ({ kind, aliases }: DetailsEditing) => ({ own, rules, isEditor: kind !== 'readOnly', aliases });
  const details = detailsFor(shownEditing);
  const groupedKeys = data ? groupedResourceKeys(pack.sheet, data.stats) : undefined;
  const shownExtra = isPrinting ? null : extraGroup;
  const extraTab = extraGroup && pack.sheet ? lastNotesTab(pack.sheet) : null;
  const layoutWith = (of: typeof sheet, shown: ShownDetails, keptTab: string | null) =>
    of && data ? sheetLayout(of, { character, data, find, details: shown, groupedKeys }, keptTab) : null;
  const layout = layoutWith(sheet, details, shownExtra && extraTab);
  const screenLayout = isPrinting ? layoutWith(screenSheet, detailsFor(editing), extraTab) : layout;
  const asked = useHolding(pack, pluginId, character);
  const ownScreen = screenLayout && arrangeSections(screenLayout, isNarrow ?? false);
  const onScreen = ownScreen && asked && data ? withTab(ownScreen, holdingTabId, asked.holding.name) : ownScreen;
  const hasTabs = Boolean(ownScreen && ownScreen.panels.length > 0);
  const showHolding = useCallback(() => {
    if (hasTabs) {
      onShowSection?.(holdingTabId);
    }
  }, [hasTabs, onShowSection]);
  const holding = useHoldingTab({
    asked,
    pack,
    content: data && { character, data, find },
    play,
    onShow: onShowSection ? showHolding : null,
  });
  const arrangement = layout && isPrinting ? arrangeSections(layout, false) : onScreen;
  const tabsShown = onScreen && isNarrow !== null ? JSON.stringify(panelIds(onScreen)) : null;

  useEffect(() => {
    if (tabsShown !== null) {
      onTabsShown?.(JSON.parse(tabsShown) as string[]);
    }
  }, [onTabsShown, tabsShown]);

  const offersAliases =
    onScreen !== null &&
    [
      ...onScreen.header,
      ...onScreen.start,
      ...onScreen.main,
      ...onScreen.side,
      ...onScreen.panels.flatMap(({ sections }) => sections),
    ].some(({ id }) => groups.get(id)?.facts.some(({ kind }) => kind === 'aliases'));
  const offerAliases = editing.kind === 'open' ? editing.offerAliases : null;

  useEffect(() => (offersAliases ? offerAliases?.() : undefined), [offerAliases, offersAliases]);

  const extraBelow = shownExtra && !extraTab && <ExtraGroupSection group={shownExtra} level={headingLevel} />;
  const extraCommand = shownExtra?.add && onShowSection && (
    <ExtraGroupCommand
      id={shownExtra.id}
      title={shownExtra.add.title}
      run={shownExtra.add.run}
      tab={extraTab}
      onShowSection={onShowSection}
    />
  );

  if (!sheet) {
    return (
      <>
        <Alert tone={Tone.Info} title={t`This rule system has no character sheet yet`} />
        {extraCommand}
        {extraBelow}
      </>
    );
  }
  if (!data || !layout || !arrangement) {
    return <Spinner label={t`Loading the character sheet`} />;
  }

  const placed = layout.header;
  const content = { character, data, find, details, groupedKeys };
  const tableField = [...layout.others, ...(layout.header?.sections ?? [])]
    .flatMap((section) => shownFields(section.fields, content))
    .find((field) => isEntryTable(field, data.stats));
  const { inTable, others } = splitLists(lists, tableField ?? null, find);
  const loose = looseChoices(
    layout,
    content,
    others,
    isPrinting ? [] : changeable.filter((list) => !inTable.includes(list)),
    isLocked,
  );
  const sheetFeatures = {
    filter: onFeatureFilterChange ? (featureFilter ?? null) : ownFeatureFilter,
    onFilterChange: onFeatureFilterChange ?? setOwnFeatureFilter,
    isPrinting,
    level: headingLevel,
    lists: others,
    tableLists: inTable,
    looseInFields: loose.inFields,
    entryFilter: onEntryFilterChange ? (entryFilter ?? null) : ownEntryFilter,
    onEntryFilterChange: onEntryFilterChange ?? setOwnEntryFilter,
    groupedKeys,
  };
  const { header, start, side, panels, defaultPanel } = arrangement;
  const hasStartTab = panels[0]?.id === startTabId;
  const shownSection = onSectionFilterChange ? (sectionFilter ?? null) : ownSectionFilter;
  const opensExtraTab = extraTab !== null && shownSection === extraGroup?.id;
  const requestedTab = (onTabChange ? activeTab : ownTab) ?? (opensExtraTab ? extraTab : null);
  const changeTab = onTabChange ?? setOwnTab;
  const noteCommands =
    onShowSection && play && !isPrinting && onScreen
      ? shownNotes(sheet.sections).map(({ bind, sectionId, label }): NoteCommand => {
          const panel = onScreen.panels.find(({ sections }) => sections.some(({ id }) => id === sectionId));
          return { bind, name: localize(label), tab: panel?.id ?? null };
        })
      : [];
  const render = (shown: readonly SheetSectionData[]) =>
    shown.map((section) => (
      <SheetSection
        key={section.id}
        section={section}
        level={headingLevel}
        pack={pack}
        pluginId={pluginId}
        character={character}
        data={data}
      />
    ));

  const main = (
    <SheetMain $isBesideStart={start.length > 0}>
      {render(arrangement.main.filter(({ id }) => id !== earlierSectionId))}
      {panels.length > 0 && (
        <Tabs
          variant={TabsVariant.Underline}
          activationMode="manual"
          value={openPanel(arrangement, requestedTab)}
          onValueChange={(tab) => changeTab(tab === defaultPanel && !opensExtraTab ? null : tab)}
        >
          <TabsScroller>
            <TabsList aria-label={t`Character sheet`}>
              {panels.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id}>
                  {tab.label ? localize(tab.label) : t`Attributes`}
                </TabsTrigger>
              ))}
            </TabsList>
          </TabsScroller>
          {panels.map((tab) => (
            <TabsContent key={tab.id} value={tab.id}>
              <SheetPanel>
                {tab.id === holdingTabId && holding?.panel(headingLevel)}
                {!isPrinting &&
                ((shownExtra && tab.id === extraTab) ||
                  tab.sections.some(
                    (section: NotedSection) => groups.has(section.id) || section.notesLook === 'grouped',
                  )) ? (
                  <DetailPanel
                    sections={tab.sections}
                    extraGroup={tab.id === extraTab ? shownExtra : null}
                    level={headingLevel}
                    filter={shownSection}
                    onFilterChange={onSectionFilterChange ?? setOwnSectionFilter}
                    pack={pack}
                    pluginId={pluginId}
                    character={character}
                    data={data}
                  />
                ) : (
                  render(tab.sections)
                )}
                <LooseChoiceSection
                  lists={loose.inTabs.get(tab.id)}
                  pack={pack}
                  character={character}
                  level={headingLevel}
                />
              </SheetPanel>
            </TabsContent>
          ))}
        </Tabs>
      )}
      <LooseChoiceSection lists={loose.onSheet} pack={pack} character={character} level={headingLevel} />
      {render(arrangement.main.filter(({ id }) => id === earlierSectionId))}
    </SheetMain>
  );

  return (
    <QuietLinksProvider value>
      <ActionFilterProvider value={filterState}>
        <SheetFeaturesProvider value={sheetFeatures}>
          <DetailsEditingProvider value={shownEditing}>
            <SheetDetailGroupsProvider value={{ groups, details, pencils }}>
              <InventoryViewProvider value={inventoryView}>
                <NotesEditingProvider value={isPrinting ? null : notesEditing}>
                  {noteCommands.length > 0 && onShowSection && (
                    <NoteCommands
                      notes={JSON.stringify(noteCommands)}
                      character={character}
                      edit={notesEditing.edit}
                      onShowSection={onShowSection}
                    />
                  )}
                  {extraCommand}
                  {!isPrinting && holding?.commands}
                  <PluginDisplay theme={pack.theme}>
                    <SheetRoot ref={rootRef} {...{ [sheetRootAttribute]: true }}>
                      {placed && (
                        <CharacterSheetHead
                          header={placed}
                          level={headingLevel}
                          pack={pack}
                          pluginId={pluginId}
                          character={character}
                          data={data}
                        />
                      )}
                      {!isPrinting && <MissingChoices pack={pack} />}
                      {data.hasFailed && (
                        <Alert
                          tone={Tone.Warning}
                          title={t`The rule system could not calculate this character`}
                          description={t`Calculated values are missing until the character is complete.`}
                        />
                      )}
                      {loadStatus === LoadStatus.Failed && (
                        <Alert
                          tone={Tone.Warning}
                          title={t`Some entries could not be loaded`}
                          description={t`They may be missing here. Check your connection and reload the page.`}
                        />
                      )}
                      {!placed && <RestActions pack={pack} character={character} stats={data.stats} />}
                      {header.length > 0 && <SheetHeader>{render(header)}</SheetHeader>}
                      {start.length > 0 || hasStartTab ? (
                        <SheetColumns $hasStartTab={hasStartTab}>
                          {start.length > 0 && <SheetStart>{render(start)}</SheetStart>}
                          {main}
                          {side.length > 0 && <SheetBelow>{render(side)}</SheetBelow>}
                        </SheetColumns>
                      ) : (
                        <SheetBody $hasSide={side.length > 0}>
                          {main}
                          {side.length > 0 && <SheetSide>{render(side)}</SheetSide>}
                        </SheetBody>
                      )}
                      {!isPrinting && !hasTabs && asked && holding && (
                        <SectionRoot aria-label={localize(asked.holding.name)}>
                          <HeaderLineHeading level={headingLevel} size={HeadingSize.Medium}>
                            {localize(asked.holding.name)}
                          </HeaderLineHeading>
                          {holding.panel(Math.min(headingLevel + 1, 5) as SheetSectionLevel)}
                        </SectionRoot>
                      )}
                      {extraBelow}
                      {pack.attribution && (
                        <SheetAttribution>
                          <MarkdownView>{localize(pack.attribution)}</MarkdownView>
                        </SheetAttribution>
                      )}
                    </SheetRoot>
                  </PluginDisplay>
                </NotesEditingProvider>
              </InventoryViewProvider>
            </SheetDetailGroupsProvider>
          </DetailsEditingProvider>
        </SheetFeaturesProvider>
      </ActionFilterProvider>
    </QuietLinksProvider>
  );
}
