export type StudioUser = {
  displayName: string;
  email?: string;
};

export type StudioGraphQLRequest = {
  query: string;
  variables?: Record<string, unknown>;
};

export type StudioApi = {
  version: () => Promise<string>;
  auth: {
    user: () => Promise<StudioUser | null>;
    signIn: () => Promise<StudioUser | null>;
    signOut: () => Promise<void>;
  };
  graphql: (request: StudioGraphQLRequest) => Promise<unknown>;
};
