export const ContextKind = {
  Campaign: 'campaign' as ContextKind,
  World: 'world' as ContextKind,
};
export type ContextKind = 'campaign' | 'world';

export type AppRouteHandle = {
  context?: ContextKind;
};
