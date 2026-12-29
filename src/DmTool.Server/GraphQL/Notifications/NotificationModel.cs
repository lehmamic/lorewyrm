using DmTool.Application.Notifications;
using DmTool.Domain.Notifications;
using DmTool.Server.GraphQL.Sessions;
using NodaTime;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("Notification")]
public sealed record NotificationModel(
    [property: ID("Notification")] NotificationId Id,
    NotificationKind Kind,
    SessionCampaignModel Campaign,
    [property: GraphQLDescription(
        "The session it is about. With a character it is a stand-in: a deleted session with the name of the character as its title.")]
    NotificationSessionModel Session,
    [property: GraphQLDescription("The character it is about. Null when it is about a session.")]
    NotificationCharacterModel? Character,
    string? ActorName,
    LocalDateTime? Date,
    Instant CreatedAt,
    bool IsRead)
{
    public static NotificationModel From(NotificationResponse notification) =>
        new(
            NotificationId.From(notification.Id),
            notification.Kind,
            SessionCampaignModel.From(notification.Campaign),
            notification.Session is { } session
                ? NotificationSessionModel.From(session)
                : NotificationSessionModel.StandInFor(notification.Character),
            notification.Character is { } character ? NotificationCharacterModel.From(character) : null,
            notification.ActorName,
            notification.Date,
            notification.CreatedAt,
            notification.ReadAt is not null);
}
