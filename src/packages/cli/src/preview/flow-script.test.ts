import { describe, expect, it } from 'vitest';

import { parseFlow } from './flow-script.ts';

const commandOf = (line: string) => parseFlow(line, 'x.flow')[0]!.command;

describe('parseFlow', () => {
  it.each([
    ['create', { op: 'create' }],
    ['start change', { op: 'start', workflow: 'change' }],
    ['select "Night captain"', { op: 'select', entry: 'Night captain' }],
    ['choose "Lantern colour" "Blue"', { op: 'choose', choice: 'Lantern colour', options: ['Blue'] }],
    [
      'choose "Cantrips" from "Magic Initiate"',
      { op: 'choose', choice: 'Cantrips', from: 'Magic Initiate', options: [] },
    ],
    ['choose "from" "from"', { op: 'choose', choice: 'from', options: ['from'] }],
    [
      'assign "Gifts" "Nerve"=2 Wit=+1',
      {
        op: 'assign',
        choice: 'Gifts',
        values: [
          ['Nerve', 2],
          ['Wit', 1],
        ],
      },
    ],
    ['dice "Fate" from "Warden" 15 9', { op: 'dice', choice: 'Fate', from: 'Warden', totals: [15, 9] }],
    ['locked "Path" "Seer" "no new seers"', { op: 'locked', choice: 'Path', option: 'Seer', why: 'no new seers' }],
    ['see "#1" "a  b" # a comment', { op: 'see', texts: ['#1', 'a  b'] }],
    ['type "Character name" ""', { op: 'type', field: 'Character name', text: '' }],
    ['shot review-1', { op: 'shot', name: 'review-1' }],
  ])('reads %s', (line, command) => {
    expect(commandOf(line)).toEqual(command);
  });

  it('keeps the number of the line and leaves out blank lines and comments', () => {
    expect(parseFlow('# start\n\n  create  \r\nnext\n', 'x.flow').map(({ line, text }) => [line, text])).toEqual([
      [3, 'create'],
      [4, 'next'],
    ]);
  });

  it('names every wrong line at once', () => {
    const script = [
      'create',
      'jump',
      'choose',
      'select "Warden',
      'assign "Gifts" "Nerve"',
      'dice "Fate" six',
      'shot ../out',
      'locale fr',
      'next step',
      'constructor',
    ].join('\n');

    expect(() => parseFlow(script, 'x.flow')).toThrow(
      /x\.flow:2: unknown command "jump"[\s\S]*x\.flow:3: write choose[\s\S]*x\.flow:4: a quote is not closed[\s\S]*x\.flow:5: "Nerve" is no[\s\S]*x\.flow:6: "six" is no number[\s\S]*x\.flow:7: the name of a shot[\s\S]*x\.flow:8: write locale[\s\S]*x\.flow:9: write next alone[\s\S]*x\.flow:10: unknown command/,
    );
  });

  it('refuses a file without a command', () => {
    expect(() => parseFlow('# nothing\n', 'x.flow')).toThrow('x.flow has no command.');
  });
});
