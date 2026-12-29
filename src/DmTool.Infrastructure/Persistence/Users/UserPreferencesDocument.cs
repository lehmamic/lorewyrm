using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed record UserPreferencesDocument(
    UserId Id,
    UserTheme? Theme,
    string? Locale,
    bool? StudioHintDismissed,
    MeasurementSystem? MeasurementSystem,
    PaperFormat? PaperFormat,
    Instant? UpdatedAt,
    IReadOnlyList<NotificationKind>? MutedMails)
{
    public const string CollectionName = "userPreferences";

    public static UserPreferencesDocument From(UserPreferences preferences) =>
        new(
            preferences.Id,
            preferences.Theme,
            preferences.Locale,
            preferences.StudioHintDismissed,
            preferences.MeasurementSystem,
            preferences.PaperFormat,
            preferences.UpdatedAt,
            preferences.MutedMails);

    public UserPreferences ToUserPreferences() =>
        new(Id, Theme, Locale, StudioHintDismissed, MeasurementSystem, PaperFormat, UpdatedAt, MutedMails);
}
