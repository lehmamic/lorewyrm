export const secretTitleMaxLength = 120;
export const secretTextMaxLength = 20_000;

export const newSecretId = '_new';

export type SecretContent = { title: string; text: string };

export const emptySecret: SecretContent = { title: '', text: '' };

export const isSameSecret = (left: SecretContent, right: SecretContent) =>
  left.title === right.title && left.text === right.text;
