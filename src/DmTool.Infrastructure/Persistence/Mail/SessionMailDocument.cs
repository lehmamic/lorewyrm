using DmTool.Application.Abstractions.Persistence;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed record SessionMailDocument(
    SessionMailKey Id, SessionSnapshotDocument Before, Instant CreatedAt, Instant DueAt, Guid Revision)
{
    public const string CollectionName = "sessionMails";

    public PendingSessionMail ToPending() => new(Id.SessionId, Id.RecipientId, Before.ToSnapshot(), Revision);
}
