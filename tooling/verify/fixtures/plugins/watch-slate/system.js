const text = (en, de) => ({ en, de });

definePlugin({
  deriveStats: () => ({
    values: {},
    resources: { chalk: { max: 2, recharge: 'dusk' } },
    actions: [
      {
        id: 'mark',
        label: text('Chalk the door', 'Tür ankreiden'),
        description: text(
          'A cross tells the next watch that the house is empty.',
          'Ein Kreuz sagt der nächsten Wacht, dass das Haus leer ist.',
        ),
        resource: 'chalk',
      },
      {
        id: 'throw',
        label: text('Throw the slate', 'Tafel werfen'),
        properties: text('Thrown once', 'Einmal werfbar'),
        rolls: ['slate'],
      },
    ],
  }),
  resolveRoll: () => null,
  describeRolls: ({ rolls }) =>
    rolls ? [] : [{ id: 'slate', type: 'attack', label: 'Slate', modifier: 2, dice: '1d20+2', text: '+2' }],
});
