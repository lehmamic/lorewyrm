using DmTool.Application.Users;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Users;

[GraphQLName("UserPreferences")]
public sealed record UserPreferencesModel(
    UserTheme? Theme,
    string? Locale,
    bool? StudioHintDismissed,
    MeasurementSystem? MeasurementSystem,
    PaperFormat? PaperFormat,
    [property: GraphQLDescription("The news that the viewer gets no mail about. They still show up in the notification center.")]
    IReadOnlyList<NotificationKind> MutedMails)
{
    public static UserPreferencesModel From(UserPreferencesResponse preferences) =>
        new(
            preferences.Theme,
            preferences.Locale,
            preferences.StudioHintDismissed,
            preferences.MeasurementSystem,
            preferences.PaperFormat,
            preferences.MutedMails);
}
