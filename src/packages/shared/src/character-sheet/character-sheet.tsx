import { useLingui } from '@lingui/react/macro';
import { useMemo, useState } from 'react';

import {
  Alert,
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

import { PluginDisplay } from '../plugin-display/plugin-display';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import { ActionFilterProvider } from './action-filter-context';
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
import { CharacterHeader } from './header/character-header';
import { placeSections } from './header/place-sections';
import { RestActions } from './rest-actions';
import { shownFields, usedEntries } from './sheet-content';
import { SheetSection, type SheetSectionLevel } from './sheet-section';
import { type CharacterSheetData, needsRolls, useCharacterSheet } from './use-character-sheet';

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
};

const noSections: SheetSectionData[] = [];

export function CharacterSheet({
  pack,
  pluginId,
  character,
  stored,
  headingLevel = 2,
  activeTab,
  onTabChange,
  actionFilter,
  onActionFilterChange,
}: CharacterSheetProps) {
  const { t } = useLingui();
  const [ownTab, setOwnTab] = useState<string | null>(null);
  const [ownFilter, setOwnFilter] = useState<string | null>(null);
  const filterState = useMemo(
    () =>
      onActionFilterChange
        ? { value: actionFilter ?? null, onChange: onActionFilterChange }
        : { value: ownFilter, onChange: setOwnFilter },
    [actionFilter, onActionFilterChange, ownFilter],
  );
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const data = useCharacterSheet(pluginId, character, needsRolls(pack.sheet?.sections ?? noSections), stored);
  useLoadRuleEntries(usedEntries(character, data));

  if (!pack.sheet) {
    return <Alert tone={Tone.Info} title={t`This rule system has no character sheet yet`} />;
  }
  if (!data) {
    return <Spinner label={t`Loading the character sheet`} />;
  }

  const content = { character, data, find };
  const sections = pack.sheet.sections.filter((section) => shownFields(section.fields, content).length > 0);
  const { header: placed, others } = placeSections(pack.sheet, sections, content);
  const tabs = (pack.sheet.tabs ?? []).filter((tab) => others.some((section) => section.tab === tab.id));
  const firstTab = tabs[0]?.id;
  const requestedTab = onTabChange ? activeTab : ownTab;
  const shownTab = tabs.find((tab) => tab.id === requestedTab)?.id ?? firstTab;
  const changeTab = onTabChange ?? setOwnTab;
  const inArea = (area: NonNullable<SheetSectionData['area']>) =>
    others.filter((section) => !section.tab && (section.area ?? 'main') === area);
  const header = inArea('header');
  const start = inArea('start');
  const side = inArea('side');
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
      {render(inArea('main'))}
      {tabs.length > 0 && (
        <Tabs
          variant={TabsVariant.Underline}
          activationMode="manual"
          value={shownTab}
          onValueChange={(tab) => changeTab(tab === firstTab ? null : tab)}
        >
          <TabsScroller>
            <TabsList aria-label={t`Character sheet`}>
              {tabs.map((tab) => (
                <TabsTrigger key={tab.id} value={tab.id}>
                  {localize(tab.label)}
                </TabsTrigger>
              ))}
            </TabsList>
          </TabsScroller>
          {tabs.map((tab) => (
            <TabsContent key={tab.id} value={tab.id}>
              <SheetPanel>{render(others.filter((section) => section.tab === tab.id))}</SheetPanel>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </SheetMain>
  );

  const rests = <RestActions pack={pack} character={character} stats={data.stats} />;

  return (
    <ActionFilterProvider value={filterState}>
      <PluginDisplay theme={pack.theme}>
        <SheetRoot>
          {data.hasFailed && (
            <Alert
              tone={Tone.Warning}
              title={t`The rule system could not calculate this character`}
              description={t`Calculated values are missing until the character is complete.`}
            />
          )}
          {placed ? (
            <CharacterHeader
              header={placed}
              level={headingLevel}
              rests={rests}
              pack={pack}
              pluginId={pluginId}
              character={character}
              data={data}
            />
          ) : (
            rests
          )}
          {header.length > 0 && <SheetHeader>{render(header)}</SheetHeader>}
          {start.length > 0 ? (
            <SheetColumns>
              <SheetStart>{render(start)}</SheetStart>
              {main}
              {side.length > 0 && <SheetBelow>{render(side)}</SheetBelow>}
            </SheetColumns>
          ) : (
            <SheetBody $hasSide={side.length > 0}>
              {main}
              {side.length > 0 && <SheetSide>{render(side)}</SheetSide>}
            </SheetBody>
          )}
          {pack.attribution && (
            <SheetAttribution>
              <MarkdownView>{localize(pack.attribution)}</MarkdownView>
            </SheetAttribution>
          )}
        </SheetRoot>
      </PluginDisplay>
    </ActionFilterProvider>
  );
}
