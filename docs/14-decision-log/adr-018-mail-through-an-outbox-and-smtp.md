# ADR-018: Send mail over SMTP through an outbox

## Status

Accepted

## Context

The server sends invitations by mail, and Keycloak confirms addresses and resets passwords. The mail provider, Mailtrap, can be
unreachable, and several instances of the server can run at the same time, at least during a deploy. Mailtrap also has an HTTP API, but Keycloak speaks only SMTP.

## Decision

We will send all mail over SMTP. The server queues its mails in an outbox in MongoDB, from which any replica sends them.

## Consequences

- Server and Keycloak share one provider and one sender. Locally the same code sends to Mailpit.
- A failing provider does not fail a use case. Mails are retried and dropped after several attempts.
- A mail can arrive twice when a replica dies between sending and deleting.
- Saving and queuing are not one transaction, so a mail can be lost. Invitations therefore also work with a copied link.
