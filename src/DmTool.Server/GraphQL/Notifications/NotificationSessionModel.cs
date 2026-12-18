using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("NotificationSession")]
public sealed record NotificationSessionModel([property: ID("Session")] SessionId SessionId, string Title)
{
    public static NotificationSessionModel From(SessionReferenceResponse session) =>
        new(Domain.Sessions.SessionId.From(session.Id), session.Name);
}
