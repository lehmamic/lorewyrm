type HostApiV2 = {
  dice: {
    roll: (spec: { count: number; sides: number }) => {
      total: number;
      dice: { sides: number; value: number; kept: boolean }[];
    };
  };
};

type Request = {
  roll: { type: string; pool: string[] };
  character?: { values: Record<string, number> };
  target?: { difficulty?: number };
};

export default {
  derive(character: { level?: number }) {
    return { hitPoints: (character.level ?? 1) * 6 };
  },
  roll(request: Request, host: HostApiV2) {
    const count = request.roll.pool.reduce((total, key) => total + (request.character?.values[key] ?? 0), 0);
    const result = host.dice.roll({ count, sides: 6 });
    return {
      type: 'pool',
      total: result.total,
      dice: result.dice,
      outcome: result.total >= (request.target?.difficulty ?? 0) ? 'success' : 'failure',
    };
  },
};
