import { useLingui } from '@lingui/react/macro';
import { UserPlus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Button,
  ButtonVariant,
  Combobox,
  Field,
  SettingsSection,
  SettingsSectionBody,
  SettingsSectionFooter,
  toast,
  Tone,
} from '@lorewyrm/design-system';

import { MutationError } from '../relay/use-promise-mutation';
import type { inviteForm_query$key } from './__generated__/inviteForm_query.graphql';
import { InviteeField, InviteFormRoot } from './invite-form.styled';
import { type InviteeInput, inviteeOf } from './invitee';

type InviteFormProps = {
  query: inviteForm_query$key;
  memberIds: string[];
  description: string;
  roleField?: ReactNode;
  isProcessing: boolean;
  onInvite: (invitee: InviteeInput) => Promise<unknown>;
};

export function InviteForm({ query, memberIds, description, roleField, isProcessing, onInvite }: InviteFormProps) {
  const { t } = useLingui();
  const { knownPeople } = useFragment(
    graphql`
      fragment inviteForm_query on Query {
        knownPeople {
          userId
          displayName
        }
      }
    `,
    query,
  );
  const [typed, setTyped] = useState<string | null>(null);
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const people = knownPeople
    .filter((person) => !memberIds.includes(person.userId))
    .map((person) => ({ value: person.userId, label: person.displayName }));
  const options = typed === null ? people : [...people, { value: typedValue, label: typed }];
  const selected = options.find((option) => option.value === value);

  const invite = async () => {
    if (!selected) {
      return;
    }

    const name = selected.label;
    const invitee: InviteeInput = selected.value === typedValue ? inviteeOf(name) : { userId: selected.value };
    setError(null);

    try {
      await onInvite(invitee);
      setTyped(null);
      setValue(null);
      toast({
        title: t`Invited ${name}`,
        description:
          'email' in invitee
            ? t`The link goes out by email. You can also copy it from the invitation.`
            : t`Copy the link of the invitation and send it.`,
        tone: Tone.Success,
      });
    } catch (failure) {
      setError(failure instanceof MutationError ? failure.message : t`The invitation did not work. Please try again.`);
    }
  };

  return (
    <SettingsSection title={t`Invite`} description={description}>
      <SettingsSectionBody>
        <InviteFormRoot
          id="invite-form"
          onSubmit={(event) => {
            event.preventDefault();
            void invite();
          }}
        >
          <InviteeField>
            <Field label={t`Name or email`} error={error}>
              <Combobox
                options={options}
                value={value}
                onValueChange={(next) => {
                  setValue(next);
                  setError(null);
                }}
                onCreate={(query) => {
                  setTyped(query);
                  setValue(typedValue);
                  setError(null);
                }}
                createLabel={(query) => t`Invite ${query}`}
                placeholder={t`Choose or type a person`}
                searchPlaceholder={t`Type a name or an email`}
                emptyText={t`Type a name or an email to invite someone new.`}
              />
            </Field>
          </InviteeField>
          {roleField}
        </InviteFormRoot>
      </SettingsSectionBody>
      <SettingsSectionFooter hint={t`Whoever opens the invitation link can join. Send it only to the person you mean.`}>
        <Button
          type="submit"
          form="invite-form"
          variant={ButtonVariant.Primary}
          iconStart={<UserPlus aria-hidden />}
          disabled={!selected}
          isLoading={isProcessing}
        >
          {t`Invite`}
        </Button>
      </SettingsSectionFooter>
    </SettingsSection>
  );
}

const typedValue = 'typed';
