import { VisuallyHidden } from '../core/visually-hidden';
import type { ProficiencyLevel } from './proficiency-level';
import { ProficiencyMarkDot, ProficiencyMarkRoot } from './proficiency-mark.styled';

export type ProficiencyMarkProps = {
  level: ProficiencyLevel;
  label: string;
};

export function ProficiencyMark({ level, label }: ProficiencyMarkProps) {
  return (
    <ProficiencyMarkRoot title={label} data-level={level}>
      <ProficiencyMarkDot $level={level} aria-hidden />
      <VisuallyHidden>{label}</VisuallyHidden>
    </ProficiencyMarkRoot>
  );
}
