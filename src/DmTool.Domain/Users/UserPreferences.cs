using System.Text.RegularExpressions;
using DmTool.Domain.Notifications;
using NodaTime;

namespace DmTool.Domain.Users;

public sealed partial class UserPreferences : Entity<UserId>
{
    public const int LocaleMaxLength = 10;

    public UserPreferences(
        UserId id,
        UserTheme? theme,
        string? locale,
        bool? studioHintDismissed,
        MeasurementSystem? measurementSystem,
        PaperFormat? paperFormat,
        Instant? updatedAt,
        IEnumerable<NotificationKind>? mutedMails = null)
    {
        Id = id;
        Theme = theme;
        Locale = locale;
        StudioHintDismissed = studioHintDismissed;
        MeasurementSystem = measurementSystem;
        PaperFormat = paperFormat;
        UpdatedAt = updatedAt;
        MutedMails = [.. mutedMails ?? []];
    }

    public UserTheme? Theme { get; private set; }

    public string? Locale { get; private set; }

    public bool? StudioHintDismissed { get; private set; }

    public MeasurementSystem? MeasurementSystem { get; private set; }

    public PaperFormat? PaperFormat { get; private set; }

    public Instant? UpdatedAt { get; private set; }

    public IReadOnlyList<NotificationKind> MutedMails { get; private set; }

    public static UserPreferences For(UserId id) =>
        new(id, theme: null, locale: null, studioHintDismissed: null, measurementSystem: null, paperFormat: null, updatedAt: null);

    public static bool IsLocale(string? value) =>
        value is { Length: <= LocaleMaxLength } && LanguageTagPattern().IsMatch(value);

    public bool Change(
        UserTheme? theme,
        string? locale,
        bool? studioHintDismissed,
        MeasurementSystem? measurementSystem,
        PaperFormat? paperFormat,
        Instant now)
    {
        if (locale is not null && !IsLocale(locale))
        {
            throw new DomainException("The locale must be a language tag such as 'de' or 'de-CH'.");
        }

        var newTheme = theme ?? Theme;
        var newLocale = locale ?? Locale;
        var newStudioHintDismissed = studioHintDismissed ?? StudioHintDismissed;
        var newMeasurementSystem = measurementSystem ?? MeasurementSystem;
        var newPaperFormat = paperFormat ?? PaperFormat;

        if (newTheme == Theme
            && newLocale == Locale
            && newStudioHintDismissed == StudioHintDismissed
            && newMeasurementSystem == MeasurementSystem
            && newPaperFormat == PaperFormat)
        {
            return false;
        }

        Theme = newTheme;
        Locale = newLocale;
        StudioHintDismissed = newStudioHintDismissed;
        MeasurementSystem = newMeasurementSystem;
        PaperFormat = newPaperFormat;
        UpdatedAt = now;

        return true;
    }

    public bool MuteMails(IReadOnlyCollection<NotificationKind> kinds, Instant now)
    {
        foreach (var kind in kinds)
        {
            if (!kind.HasMail())
            {
                throw new DomainException($"There is no mail for {kind} that could be switched off.");
            }
        }

        NotificationKind[] muted = [.. kinds.Distinct().Order()];

        if (muted.SequenceEqual(MutedMails))
        {
            return false;
        }

        MutedMails = muted;
        UpdatedAt = now;

        return true;
    }

    [GeneratedRegex(@"\A[a-z]{2,3}(-[A-Za-z0-9]{2,8})*\z")]
    private static partial Regex LanguageTagPattern();
}
