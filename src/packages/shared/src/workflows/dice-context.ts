import { createContext, useContext } from 'react';

import { rollDice } from './roll-dice';

// null: these dice give no result, so that nothing is chosen.
export type Dice = (expression: string) => number | null;

const DiceContext = createContext<Dice>((expression) => rollDice(expression));

export const DiceProvider = DiceContext.Provider;

export function useDice(): Dice {
  return useContext(DiceContext);
}
