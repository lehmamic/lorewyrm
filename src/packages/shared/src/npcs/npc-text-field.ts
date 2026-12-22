export const NpcTextField = {
  Appearance: 'appearance' as NpcTextField,
  Background: 'background' as NpcTextField,
  Motivation: 'motivation' as NpcTextField,
  Relationships: 'relationships' as NpcTextField,
  Rumours: 'rumours' as NpcTextField,
  Secret: 'secret' as NpcTextField,
};
export type NpcTextField = 'appearance' | 'background' | 'motivation' | 'relationships' | 'rumours' | 'secret';

export const npcTextFields: readonly NpcTextField[] = [NpcTextField.Appearance, NpcTextField.Background];

export const npcSecretFields: readonly NpcTextField[] = [
  NpcTextField.Motivation,
  NpcTextField.Relationships,
  NpcTextField.Rumours,
  NpcTextField.Secret,
];
