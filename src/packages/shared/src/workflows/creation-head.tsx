import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Heading } from '@lorewyrm/design-system';
import type { CharacterDraft, PluginPack, SheetSection, Workflow } from '@lorewyrm/plugin-api';

import { fallbackHeadLayout } from '../character-sheet/header/fallback-head-layout';
import { IdentityLine } from '../character-sheet/header/identity-line';
import { SheetHead } from '../character-sheet/header/sheet-head';
import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { HeadActions, HeadNameBar } from '../characters/character-head.styled';

type CreationHeadProps = {
  name: string;
  workflow: Workflow;
  pack: PluginPack;
  pluginId: string;
  character: CharacterDraft;
  sheet: CharacterSheetData | null;
  avatar: ReactNode;
  coverUrl: string | null | undefined;
  actions: ReactNode;
};

// For a plugin that names no identity section: what each step with one pick holds.
function chosenSection(workflow: Workflow, label: string): SheetSection {
  return {
    id: 'app-chosen',
    label: { en: label },
    fields: workflow.steps.flatMap((step) => {
      const type = step.kind === 'select-entry' ? step.entries?.types?.[0] : undefined;
      return type ? [{ id: step.id, widget: 'entries', bind: `entries:${type}`, from: step.entries }] : [];
    }),
  };
}

export function CreationHead(props: CreationHeadProps) {
  const { name, workflow, pack, pluginId, character, sheet, avatar, coverUrl, actions } = props;
  const { t } = useLingui();
  const identity =
    pack.sheet?.sections.find(({ id }) => id === pack.sheet?.header?.identity) ??
    chosenSection(workflow, t`Chosen so far`);

  return (
    <SheetHead
      layout={fallbackHeadLayout}
      coverUrl={coverUrl}
      parts={{
        avatar,
        name: (
          <HeadNameBar>
            <Heading level={1}>{name.trim() || t`Unnamed character`}</Heading>
            <HeadActions>{actions}</HeadActions>
          </HeadNameBar>
        ),
        status: sheet && (
          <IdentityLine
            section={identity}
            emptyText={t`Nothing chosen yet`}
            pack={pack}
            pluginId={pluginId}
            character={character}
            data={sheet}
          />
        ),
      }}
    />
  );
}
