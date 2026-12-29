using DmTool.Domain.Notifications;
using DmTool.Domain.Users;

namespace DmTool.Application.Users;

public sealed record UserPreferencesResponse(
    UserTheme? Theme,
    string? Locale,
    bool? StudioHintDismissed,
    MeasurementSystem? MeasurementSystem,
    PaperFormat? PaperFormat,
    IReadOnlyList<NotificationKind> MutedMails);
