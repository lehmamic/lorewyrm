export type AppControlAction =
  | { kind: 'view' }
  | { kind: 'list' }
  | { kind: 'search'; text: string; commandId?: string }
  | { kind: 'run'; commandId: string; parameters: Record<string, string> };

export type AppControlRequest = { id: string; sessionId: string; action: AppControlAction };

export type AppControlAnswer = { id: string; result: unknown; error: null } | { id: string; error: string };

export type StudioAppControlApi = {
  onRequest: (listener: (request: AppControlRequest) => void) => () => void;
  answer: (answer: AppControlAnswer) => void;
};
