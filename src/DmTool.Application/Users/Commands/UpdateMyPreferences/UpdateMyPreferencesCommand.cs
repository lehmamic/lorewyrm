using DmTool.Domain.Notifications;
using DmTool.Domain.Users;
using Mediator;

namespace DmTool.Application.Users.Commands.UpdateMyPreferences;

public sealed record UpdateMyPreferencesCommand(
    UserTheme? Theme,
    string? Locale,
    bool? StudioHintDismissed,
    MeasurementSystem? MeasurementSystem,
    PaperFormat? PaperFormat,
    IReadOnlyList<NotificationKind>? MutedMails = null)
    : ICommand<UserPreferencesResponse>;
