import { useLingui } from '@lingui/react/macro';
import { Check } from 'lucide-react';
import { Fragment } from 'react';
import { Link } from 'react-router';

import { campaignSessionsPath } from '../routing/app-path';
import type { EarlierSession } from './earlier-sessions';
import { PlayedHistory } from './scene-tab.styled';

export function PlayedIn({ campaignId, sessions }: { campaignId: string; sessions: readonly EarlierSession[] }) {
  const { t } = useLingui();

  return (
    <PlayedHistory>
      <Check aria-hidden />
      <span>{t`Played in`}</span>
      {sessions.map(({ id, title }, index) => (
        <Fragment key={id}>
          <Link to={campaignSessionsPath(campaignId, id)}>{title}</Link>
          {index < sessions.length - 1 && <span aria-hidden>·</span>}
        </Fragment>
      ))}
    </PlayedHistory>
  );
}
