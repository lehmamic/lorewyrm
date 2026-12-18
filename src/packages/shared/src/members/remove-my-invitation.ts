import type { RecordSourceSelectorProxy } from 'relay-runtime';

export function removeMyInvitation(store: RecordSourceSelectorProxy<unknown>, token: unknown) {
  const root = store.getRoot();
  const invitations = root.getLinkedRecords('myInvitations');

  if (typeof token === 'string' && invitations) {
    root.setLinkedRecords(
      invitations.filter((invitation) => invitation?.getValue('token') !== token),
      'myInvitations',
    );
  }
}
