import { EntryTypeIcon } from '../compendium/entry-type-icon';
import { parseEntryTypeDefinition } from '../compendium/parse-entry-type-definition';
import { useEntryTypeLabels } from '../compendium/use-entry-type-labels';
import { useLocale } from '../i18n/locale-provider';
import { TypeCount, TypeCountList } from './content-pack-type-counts.styled';

export type ContentPackTypeCountsProps = {
  types: ReadonlyArray<{
    readonly type: string;
    readonly count: number;
    readonly typeDefinition: string | null | undefined;
  }>;
};

export function ContentPackTypeCounts({ types }: ContentPackTypeCountsProps) {
  const { locale } = useLocale();
  const { typePluralLabel } = useEntryTypeLabels();

  if (types.length === 0) {
    return null;
  }

  return (
    <TypeCountList>
      {types.map(({ type, count, typeDefinition }) => {
        const definition = parseEntryTypeDefinition(typeDefinition);

        return (
          <TypeCount key={type}>
            <EntryTypeIcon type={type} definition={definition} />
            {typePluralLabel(type, definition)} {count.toLocaleString(locale)}
          </TypeCount>
        );
      })}
    </TypeCountList>
  );
}
