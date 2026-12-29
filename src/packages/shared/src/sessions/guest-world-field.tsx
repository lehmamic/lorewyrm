import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import { Combobox, Field, Heading, HeadingSize } from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { worldPath } from '../routing/app-path';
import type { guestWorldField_session$key } from './__generated__/guestWorldField_session.graphql';
import { PlanSection } from './session-plan.styled';
import { useChangeSessionGuestWorldMutation } from './use-change-session-guest-world-mutation';

const homeWorld = 'home';

export type WorldOption = { id: string; name: string };

type GuestWorldFieldProps = {
  session: guestWorldField_session$key;
  homeWorldName: string;
  worlds: readonly WorldOption[];
};

export function GuestWorldField({ session: sessionRef, homeWorldName, worlds }: GuestWorldFieldProps) {
  const { t } = useLingui();
  const showError = useErrorToast();
  const { execute, isProcessing } = useChangeSessionGuestWorldMutation();
  const { id, plan } = useFragment(
    graphql`
      fragment guestWorldField_session on Session {
        id
        plan {
          guestWorld {
            worldId
            name
            viewerCanView
          }
        }
      }
    `,
    sessionRef,
  );
  const guest = plan?.guestWorld;
  const known =
    guest && !worlds.some((world) => world.id === guest.worldId) ? [{ id: guest.worldId, name: guest.name }] : [];

  return (
    <GuestWorldSelect
      homeWorldName={homeWorldName}
      worlds={[...known, ...worlds]}
      worldId={guest?.worldId ?? null}
      disabled={isProcessing}
      onChange={(worldId) => void execute({ input: { id, worldId } }).catch(showError)}
    >
      {guest?.viewerCanView && <Link to={worldPath(guest.worldId)}>{t`Open ${guest.name}`}</Link>}
    </GuestWorldSelect>
  );
}

type GuestWorldSelectProps = {
  homeWorldName: string;
  worlds: readonly WorldOption[];
  worldId: string | null;
  disabled?: boolean;
  onChange: (worldId: string | null) => void;
  children?: ReactNode;
};

export function GuestWorldSelect({
  homeWorldName,
  worlds,
  worldId,
  disabled,
  onChange,
  children,
}: GuestWorldSelectProps) {
  const { t } = useLingui();

  return (
    <PlanSection aria-labelledby="world-heading">
      <Heading level={3} size={HeadingSize.Small} id="world-heading">
        {t`World`}
      </Heading>
      <Field
        label={t`The session plays in`}
        description={t`Pick another world when the party travels. Only game masters see this.`}
      >
        <Combobox
          options={[
            { value: homeWorld, label: homeWorldName, description: t`Home world` },
            ...worlds.map((world) => ({
              value: world.id,
              label: world.name,
              description: t`Guest world`,
            })),
          ]}
          value={worldId ?? homeWorld}
          disabled={disabled}
          onValueChange={(next) => {
            const nextId = next === homeWorld ? null : next;

            if (nextId !== worldId) {
              onChange(nextId);
            }
          }}
          placeholder={homeWorldName}
          searchPlaceholder={t`Search worlds`}
          emptyText={t`No world found`}
        />
      </Field>
      {children}
    </PlanSection>
  );
}
