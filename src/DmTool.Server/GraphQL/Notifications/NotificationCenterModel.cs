using DmTool.Application.Notifications;

namespace DmTool.Server.GraphQL.Notifications;

[GraphQLName("NotificationCenter")]
[GraphQLDescription("The notifications of the viewer in the campaigns that the viewer is a member of.")]
public sealed record NotificationCenterModel(
    [property: GraphQLDescription("The newest ones, newest first.")] IReadOnlyList<NotificationModel> Notifications,
    int TotalCount,
    int UnreadCount)
{
    public static NotificationCenterModel From(NotificationCenterResponse center) =>
        new([.. center.Notifications.Select(NotificationModel.From)], center.TotalCount, center.UnreadCount);
}
