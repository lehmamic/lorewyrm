import { useRef, useState } from 'react';

import { damaged, grantedTemporary, healed, type PointsChange, withTemporary } from './hit-points';

type UseTemporaryChoiceProps = { temporary: number; apply: (change: PointsChange) => void };

export type TemporaryChoiceState = {
  offered: number;
  temporary: number;
  takeHigher: () => void;
  takeOffered: () => void;
};

export function useTemporaryChoice({ temporary, apply }: UseTemporaryChoiceProps) {
  const [amount, setValue] = useState<number | null>(null);
  const [offered, setOffered] = useState<number | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  const change = (next: PointsChange) => {
    apply(next);
    setValue(null);
    setOffered(null);
  };
  const withAmount = (action: (points: number) => void) => () =>
    amount === null ? amountRef.current?.focus() : action(Math.round(amount));
  const choose = (next: PointsChange) => {
    change(next);
    amountRef.current?.focus();
  };

  const choice: TemporaryChoiceState | null =
    offered === null
      ? null
      : {
          offered,
          temporary,
          takeHigher: () => choose((points) => grantedTemporary(points, offered)),
          takeOffered: () => choose((points) => withTemporary(points, offered)),
        };

  return {
    amount,
    setAmount: (next: number | null) => {
      setValue(next);
      if (next !== offered) {
        setOffered(null);
      }
    },
    amountRef,
    choice,
    damage: withAmount((amount) => change((points) => damaged(points, amount))),
    heal: withAmount((amount) => change((points) => healed(points, amount))),
    setTemporary: withAmount((amount) => {
      if (amount === 0) {
        change((points) => withTemporary(points, 0));
      } else if (amount >= temporary) {
        change((points) => grantedTemporary(points, amount));
      } else {
        setOffered(amount);
      }
    }),
    removeTemporary: () => choose((points) => withTemporary(points, 0)),
  };
}
