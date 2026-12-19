export const AppCommandErrorKind = {
  Unknown: 'unknown' as AppCommandErrorKind,
  Unavailable: 'unavailable' as AppCommandErrorKind,
  InvalidParameters: 'invalid-parameters' as AppCommandErrorKind,
  NotAllowed: 'not-allowed' as AppCommandErrorKind,
  UnsavedInput: 'unsaved-input' as AppCommandErrorKind,
};
export type AppCommandErrorKind = 'unknown' | 'unavailable' | 'invalid-parameters' | 'not-allowed' | 'unsaved-input';

export class AppCommandError extends Error {
  readonly kind: AppCommandErrorKind;

  constructor(kind: AppCommandErrorKind, message: string) {
    super(message);
    this.name = 'AppCommandError';
    this.kind = kind;
  }
}
