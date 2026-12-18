// eslint-disable-next-line no-control-regex
const sequences = /\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b\[[0-9;?]*[A-Za-z]|\r/g;

export const stripAnsi = (text: string): string => text.replace(sequences, '');
