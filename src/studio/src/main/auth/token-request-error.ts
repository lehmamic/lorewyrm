export class TokenRequestError extends Error {
  readonly isRejection: boolean;

  constructor(status: number) {
    super(`Keycloak rejected the token request (${status}).`);
    this.isRejection = status === 400 || status === 401;
  }
}
