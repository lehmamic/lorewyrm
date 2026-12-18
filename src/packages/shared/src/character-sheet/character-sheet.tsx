import { useLingui } from '@lingui/react/macro';

import { Alert, Spinner, Tabs, TabsContent, TabsList, TabsTrigger, TabsVariant, Tone } from '@dm-tool/design-system';
import type { CharacterDraft, PluginPack } from '@dm-tool/system-api';

import { useLocalize } from '../rule-engine/use-localize';
import { SheetPanel, SheetRoot, TabsScroller } from './character-sheet.styled';
import { SheetSection, type SheetSectionLevel } from './sheet-section';
import { needsRolls, useCharacterSheet } from './use-character-sheet';

export type CharacterSheetProps = {
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  headingLevel?: SheetSectionLevel;
};

export function CharacterSheet({ pack, pluginId, character, headingLevel = 2 }: CharacterSheetProps) {
  const { t } = useLingui();
  const localize = useLocalize();
  const data = useCharacterSheet(pluginId, character, needsRolls(pack.sheet?.sections ?? []));

  if (!pack.sheet) {
    return <Alert tone={Tone.Info} title={t`This rule system has no character sheet yet`} />;
  }
  if (!data) {
    return <Spinner label={t`Loading the character sheet`} />;
  }

  const { sections, tabs = [] } = pack.sheet;
  const render = (tab: string | undefined) =>
    sections
      .filter((section) => section.tab === tab)
      .map((section) => (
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
      {render(undefined)}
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
              <SheetPanel>{render(tab.id)}</SheetPanel>
            </TabsContent>
          ))}
        </Tabs>
      )}
    </SheetRoot>
  );
}
