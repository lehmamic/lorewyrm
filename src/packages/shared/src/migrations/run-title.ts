export const chosenReplacement = 'CHOSEN_REPLACEMENT';

type TitledRun = {
  readonly ruleSystemId: string;
  readonly ruleSystemName: string;
  readonly targetVersion: string;
  readonly causeName: string | null | undefined;
  readonly trigger: string;
};

export function runTitle({ ruleSystemId, ruleSystemName, targetVersion, causeName, trigger }: TitledRun): string {
  if (trigger === chosenReplacement) {
    return `${causeName} → ${targetVersion}`;
  }

  const name = causeName && causeName !== ruleSystemId ? causeName : ruleSystemName;
  return `${name} ${targetVersion}`;
}
