using DmTool.Application.Users.Commands.UpdateMyPreferences;
using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Users;

[MutationType]
internal static partial class UserPreferencesMutations
{
    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "preferences")]
    [GraphQLDescription("Changes the preferences of the viewer. A field without a value stays as it is, a list replaces the former one.")]
    public static async Task<UserPreferencesModel> UpdateMyPreferencesAsync(
        UserTheme? theme,
        string? locale,
        bool? studioHintDismissed,
        MeasurementSystem? measurementSystem,
        PaperFormat? paperFormat,
        IReadOnlyList<NotificationKind>? mutedMails,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        UserPreferencesModel.From(await mediator.Send(
            new UpdateMyPreferencesCommand(theme, locale, studioHintDismissed, measurementSystem, paperFormat, mutedMails),
            cancellationToken));
}
