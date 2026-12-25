import { styled } from 'next-yak';

export const PrintAbilityRoot = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 7));
`;

export const PrintAbilityNumbers = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: calc(var(--print-unit) * 5);
  height: calc(var(--print-unit) * 46);
`;

export const PrintAbilityNumber = styled.div`
  display: grid;
  justify-items: center;
  gap: calc(var(--print-unit) * 1);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 5.5));
  text-transform: uppercase;
`;

export const PrintAbilityModifier = styled.span`
  display: grid;
  place-items: center;
  width: calc(var(--print-unit) * 34);
  height: calc(var(--print-unit) * 34);
  border: calc(var(--print-unit) * 1.5) solid var(--print-frame-border);
  border-radius: var(--radius-full);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 15));
  font-weight: var(--font-weight-bold);
`;

export const PrintAbilityScore = styled.span`
  display: grid;
  place-items: center;
  width: calc(var(--print-unit) * 24);
  height: calc(var(--print-unit) * 18);
  border: calc(var(--print-unit) * 0.75) solid var(--print-frame-border);
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 10));
  font-weight: var(--font-weight-semibold);
`;

export const PrintAbilityRolls = styled.ul`
  margin: 0;
  padding: 0 calc(var(--print-unit) * 5);
  list-style: none;
`;

export const PrintAbilityRoll = styled.li`
  display: flex;
  align-items: center;
  gap: calc(var(--print-unit) * 3);
  height: calc(var(--print-unit) * 13.5);

  &[data-type='save'] {
    margin: 0 calc(var(--print-unit) * -5) calc(var(--print-unit) * 3);
    padding: 0 calc(var(--print-unit) * 5);
    border-block: calc(var(--print-unit) * 0.5) solid var(--print-divider-strong);
    font-weight: var(--font-weight-bold);
  }
`;

export const PrintAbilityMark = styled.span`
  display: inline-flex;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 9));
`;

export const PrintAbilityValue = styled.span`
  flex: none;
  min-width: calc(var(--print-unit) * 14);
  white-space: nowrap;
  border-bottom: calc(var(--print-unit) * 0.5) solid var(--print-divider);
  font-weight: var(--font-weight-semibold);
  text-align: center;
`;

export const PrintAbilityName = styled.span`
  min-width: 0;
  font-size: max(var(--print-font-size-min), calc(var(--print-unit) * 6.5));
  line-height: 1;
`;
