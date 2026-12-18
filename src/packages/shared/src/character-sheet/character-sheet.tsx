import { useLingui } from '@lingui/react/macro';

import { Alert, Spinner, Tabs, TabsContent, TabsList, TabsTrigger, TabsVariant, Tone } from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack, SheetSection as SheetSectionData } from '@dm-tool/system-api';

import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';
import {
  SheetBody,
  SheetHeader,
  SheetMain,
  SheetPanel,
  SheetRoot,
  SheetSide,
  TabsScroller,
} from './character-sheet.styled';
import { RestActions } from './rest-actions';
import { inventoryOf, shownFields } from './sheet-content';
import { SheetSection, type SheetSectionLevel } from './sheet-section';
import { type CharacterSheetData, needsRolls, useCharacterSheet } from './use-character-sheet';

export type CharacterSheetProps = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  stored?: CharacterSheetData | null;
  headingLevel?: SheetSectionLevel;
};

const noSections: SheetSectionData[] = [];

function usedEntries(character: CharacterDraft, data: CharacterSheetData | null): string[] {
  const items = Object.values(inventoryOf(character, data?.stats ?? { values: {} }));
  return [
    ...(data?.stats.entries ?? []).map(({ id }) => id),
    ...items.flatMap((item) => ('entry' in item ? [item.entry] : [])),
    ...Object.keys(character.play?.conditions ?? {}),
  ];
}

export function CharacterSheet({ pack, pluginId, character, stored, headingLevel = 2 }: CharacterSheetProps) {
  const { t } = useLingui();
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

  const sections = pack.sheet.sections.filter(
    (section) => shownFields(section.fields, { character, data, find }).length > 0,
  );
  const tabs = (pack.sheet.tabs ?? []).filter((tab) => sections.some((section) => section.tab === tab.id));
  const inArea = (area: NonNullable<SheetSectionData['area']>) =>
    sections.filter((section) => !section.tab && (section.area ?? 'main') === area);
  const header = inArea('header');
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

  return (
    <SheetRoot>
      {data.hasFailed && (
        <Alert
          tone={Tone.Warning}
          title={t`The rule system could not calculate this character`}
          description={t`Calculated values are missing until the character is complete.`}
        />
      )}
      <RestActions pack={pack} character={character} stats={data.stats} />
      {header.length > 0 && <SheetHeader>{render(header)}</SheetHeader>}
      <SheetBody $hasSide={side.length > 0}>
        <SheetMain>
          {render(inArea('main'))}
          {tabs.length > 0 && (
            <Tabs variant={TabsVariant.Underline} defaultValue={tabs[0]!.id}>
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
                  <SheetPanel>{render(sections.filter((section) => section.tab === tab.id))}</SheetPanel>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </SheetMain>
        {side.length > 0 && <SheetSide>{render(side)}</SheetSide>}
      </SheetBody>
    </SheetRoot>
  );
}
