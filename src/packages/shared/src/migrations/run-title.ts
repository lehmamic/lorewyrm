type TitledRun = {
  readonly ruleSystemId: string;
  readonly ruleSystemName: string;
  readonly targetVersion: string;
  readonly causeName: string | null | undefined;
};

export function runTitle({ ruleSystemId, ruleSystemName, targetVersion, causeName }: TitledRun): string {
  const name = causeName && causeName !== ruleSystemId ? causeName : ruleSystemName;
  return `${name} ${targetVersion}`;
}
