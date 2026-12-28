import { useLingui } from '@lingui/react/macro';

import { Field, SegmentedControl, Select, Switch } from '@lorewyrm/design-system';

import { StoryToolbar as Toolbar } from './story.styled';
import { diaryShow, everything, gameMasterLogShow, StoryOrder, summariesShow } from './story-filter';

type StoryToolbarProps = {
  characters: ReadonlyArray<{ readonly characterId: string; readonly name: string }>;
  show: string;
  order: StoryOrder;
  asPlayers: boolean;
  canPreview: boolean;
  onShowChange: (show: string | null) => void;
  onOrderChange: (order: StoryOrder) => void;
  onAsPlayersChange: (asPlayers: boolean) => void;
};

export function StoryToolbar({
  characters,
  show,
  order,
  asPlayers,
  canPreview,
  onShowChange,
  onOrderChange,
  onAsPlayersChange,
}: StoryToolbarProps) {
  const { t } = useLingui();

  return (
    <Toolbar>
      <Field label={t`Show`}>
        <Select
          value={show}
          onValueChange={(next) => onShowChange(next === everything ? null : next)}
          options={[
            { value: everything, label: t`Everything` },
            { value: gameMasterLogShow, label: t`Game master log` },
            { value: summariesShow, label: t`Summaries` },
            ...characters.map(({ characterId, name }) => ({
              value: diaryShow(characterId),
              label: t`Diary of ${name}`,
            })),
          ]}
        />
      </Field>
      <SegmentedControl
        aria-label={t`Order`}
        value={order}
        onValueChange={(next) => onOrderChange(next as StoryOrder)}
        options={[
          { value: StoryOrder.Newest, label: t`Newest first` },
          { value: StoryOrder.Oldest, label: t`Oldest first` },
        ]}
      />
      {canPreview && (
        <Switch label={t`As the players see it`} checked={asPlayers} onCheckedChange={onAsPlayersChange} />
      )}
    </Toolbar>
  );
}
