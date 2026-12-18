import type { AppCommand } from '../app-commands';

export const CommandActivation = {
  Run: 'run' as CommandActivation,
  Pick: 'pick' as CommandActivation,
  Input: 'input' as CommandActivation,
};
export type CommandActivation = 'run' | 'pick' | 'input';

export function activationOf(command: AppCommand): CommandActivation | null {
  if (command.search) {
    return CommandActivation.Pick;
  }

  const { required, properties } = command.parameters;
  if (required.length === 0) {
    return CommandActivation.Run;
  }

  return required.length === 1 && !properties[required[0]].enum ? CommandActivation.Input : null;
}
