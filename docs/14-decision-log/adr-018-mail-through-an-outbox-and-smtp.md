# ADR-018: Mail through an outbox and SMTP

## Context

Invitations by email should reach the invited person without the inviter copying a link. Keycloak needs mail too, to
confirm emails and reset passwords. The mail provider can be unreachable, and at least two server replicas run at the
same time.

## Decision

We will send mail over SMTP through Mailtrap, and the server queues its mails in an outbox first.

- **SMTP, not the HTTP API of Mailtrap.** Keycloak speaks only SMTP, so both use the same host, token and sender. Locally
  the same code sends to Mailpit. With credentials STARTTLS is required, so the token never travels in clear text.
- **Outbox in MongoDB.** `IMailOutbox` stores the finished mail in `outgoingMails`. The `MailDispatcher` in every replica
  claims one mail at a time with `FindOneAndUpdate` and a lease of five minutes, sends it and deletes it. A failed mail is
  retried with a growing delay and dropped after eight attempts. Whatever is left expires after seven days.
- **Best effort.** There is no unit of work across collections. The invitation is saved first; when queuing the mail
  fails, that is logged and the command still succeeds. The link can always be copied.
- **Links from configuration.** `App:PublicUrl` is the base of every link and image, never the host of the request. The
  Studio calls the API too, and a forged host header would end up in the mail.
- **Language of the inviter.** The invite mutations take an optional `locale`, because the language of the recipient is
  unknown. Anything but German is English.
- **One layout.** `MailLayout` renders text and HTML. It uses tables and inline styles, because mail clients need them, and
  only colors of the design system, which a test checks.

## Status

Accepted

## Consequences

- A mail can arrive a few seconds late, and twice when a replica dies between sending and deleting.
- The outbox holds invitation links until the mail is sent. Tokens are stored in the campaign and world documents anyway.
- Restoring a withdrawn invitation sends no second mail, because the link is the same.
- A user with an unconfirmed email must confirm it at the next sign-in, which depends on Mailtrap delivering.
- There is no sending limit per user. At most 50 invitations can be open per campaign or world, but withdrawing one frees
  its slot, so the number of mails is not limited.
- Without a connection string `mail` the server starts, logs a warning and leaves the mails in the outbox.
