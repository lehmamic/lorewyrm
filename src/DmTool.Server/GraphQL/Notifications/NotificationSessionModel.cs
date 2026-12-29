using DmTool.Application.Notifications;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("NotificationSession")]
public sealed record NotificationSessionModel([property: ID("Session")] SessionId SessionId, string Title, bool IsDeleted)
{
    public static NotificationSessionModel From(NotificationSessionResponse session) =>
        new(Domain.Sessions.SessionId.From(session.Id), session.Name, session.IsDeleted);

    // Clients from before the field character show the title and open no deleted session
    public static NotificationSessionModel StandInFor(NotificationCharacterResponse? character) =>
        character is null
            ? throw new InvalidOperationException("A notification is about a session or a character.")
            : new(Domain.Sessions.SessionId.From(character.Id), character.Name ?? "", IsDeleted: true);
}
