using DmTool.Application.Notifications;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("NotificationSession")]
public sealed record NotificationSessionModel([property: ID("Session")] SessionId SessionId, string Title, bool IsDeleted)
{
    public static NotificationSessionModel From(NotificationSessionResponse session) =>
        new(Domain.Sessions.SessionId.From(session.Id), session.Name, session.IsDeleted);
}
