using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Users;

internal sealed record UserPreferencesDocument(UserId Id, UserTheme? Theme, string? Locale, Instant? UpdatedAt)
{
    public const string CollectionName = "userPreferences";

    public static UserPreferencesDocument From(UserPreferences preferences) =>
        new(preferences.Id, preferences.Theme, preferences.Locale, preferences.UpdatedAt);

    public UserPreferences ToUserPreferences() => new(Id, Theme, Locale, UpdatedAt);
}
