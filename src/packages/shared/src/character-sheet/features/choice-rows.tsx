import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { useListsName } from '../../characters/use-lists-name';
import type { ChosenList } from '../../features/chosen-lists';
import { FeatureRow } from '../../features/feature-row';
import { FeatureList } from '../../features/feature-row.styled';
import { ListPicks, useChangePencil } from './list-picks';

type ChoiceRowsProps = { lists: readonly ChosenList[]; pack: PluginPack; character: CharacterDraft };

export function ChoiceRows({ lists, pack, character }: ChoiceRowsProps) {
  const nameOf = useListsName(pack);
  const pencilOf = useChangePencil(pack);

  return (
    <FeatureList>
      {lists.map((list) => (
        <FeatureRow key={list.id} name={nameOf([list])} action={pencilOf(list)}>
          <ListPicks list={list} pack={pack} character={character} isNamed={false} />
        </FeatureRow>
      ))}
    </FeatureList>
  );
}
