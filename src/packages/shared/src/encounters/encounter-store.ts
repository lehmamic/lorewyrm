import type { RecordProxy, RecordSourceProxy } from 'relay-runtime';

export function addEncounterToCampaign(store: RecordSourceProxy, encounter: RecordProxy | null | undefined) {
  const campaignId = encounter?.getValue('campaignId');
  const campaign = typeof campaignId === 'string' ? store.get(campaignId) : null;
  const encounters = campaign?.getLinkedRecords('encounters');

  if (
    encounter &&
    campaign &&
    encounters &&
    !encounters.some((other) => other?.getDataID() === encounter.getDataID())
  ) {
    campaign.setLinkedRecords([...encounters, encounter], 'encounters');
  }
}

export function removeEncounterFromCampaign(store: RecordSourceProxy, campaignId: string, encounterId: string) {
  const campaign = store.get(campaignId);
  const encounters = campaign?.getLinkedRecords('encounters');

  if (campaign && encounters) {
    campaign.setLinkedRecords(
      encounters.filter((encounter) => encounter?.getDataID() !== encounterId),
      'encounters',
    );
  }
}
