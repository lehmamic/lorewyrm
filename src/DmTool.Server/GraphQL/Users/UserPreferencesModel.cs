using DmTool.Application.Users;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Users;

[GraphQLName("UserPreferences")]
public sealed record UserPreferencesModel(UserTheme? Theme, string? Locale)
{
    public static UserPreferencesModel From(UserPreferencesResponse preferences) =>
        new(preferences.Theme, preferences.Locale);
}
