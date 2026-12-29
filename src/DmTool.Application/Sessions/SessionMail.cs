using System.Globalization;
using DmTool.Application.Mail;
using DmTool.Domain.Notifications;
using NodaTime;
using NodaTime.Text;

namespace DmTool.Application.Sessions;

internal static class SessionMail
{
    private static readonly LocalDateTimePattern EnglishDate =
        LocalDateTimePattern.Create("dddd, MMMM d, yyyy 'at' h:mm tt", CultureInfo.GetCultureInfo("en-US"));

    private static readonly LocalDateTimePattern GermanDate =
        LocalDateTimePattern.Create("dddd, d. MMMM yyyy, HH:mm 'Uhr'", CultureInfo.GetCultureInfo("de-DE"));

    public static MailContent Compose(
        MailLanguage language,
        SessionNews news,
        string sessionTitle,
        string campaignName,
        bool isSessionDeleted,
        string link,
        string settingsLink)
    {
        var session = MailText.SingleLine(sessionTitle) ?? string.Empty;
        var campaign = MailText.SingleLine(campaignName) ?? string.Empty;
        var (title, body) = language == MailLanguage.German
            ? German(news, session, campaign)
            : English(news, session, campaign);

        return language == MailLanguage.German
            ? new MailContent(
                language,
                title,
                title,
                body,
                isSessionDeleted ? "Sessions öffnen" : "Session öffnen",
                link,
                MailText.LinkHint(language),
                $"Du bekommst diese Mail, weil du Mitglied der Kampagne „{campaign}“ bist.",
                new MailLink("Einstellen, welche Mails du bekommst", settingsLink))
            : new MailContent(
                language,
                title,
                title,
                body,
                isSessionDeleted ? "Open sessions" : "Open session",
                link,
                MailText.LinkHint(language),
                $"You get this mail because you are a member of the campaign “{campaign}”.",
                new MailLink("Choose which mails you get", settingsLink));
    }

    private static (string Title, string Body) English(SessionNews news, string session, string campaign)
    {
        var subject = $"The session “{session}” in the campaign “{campaign}”";
        var date = Format(news.Date, EnglishDate);
        var former = Format(news.FormerDate, EnglishDate);

        return news.Kind switch
        {
            NotificationKind.SessionCreated => ($"New session “{session}”", $"{subject} takes place on {date}."),
            NotificationKind.DateFixed => ($"“{session}” has a date", $"{subject} takes place on {date}."),
            NotificationKind.SessionMoved => (
                $"“{session}” has been moved",
                $"{subject} has been moved. New date: {date}. Former date: {former}."),
            NotificationKind.SessionCancelled => (
                $"“{session}” is cancelled",
                date is null ? $"{subject} is cancelled. Its date poll is closed." : $"{subject} no longer takes place on {date}."),
            NotificationKind.PollOpened => (
                $"Date poll for “{session}”",
                $"{subject} has a date poll. Open the session to see the suggested dates."
                + (former is null ? string.Empty : $" It no longer takes place on {former}.")),
            _ => throw new InvalidOperationException($"There is no mail for {news.Kind}."),
        };
    }

    private static (string Title, string Body) German(SessionNews news, string session, string campaign)
    {
        var subject = $"Die Session „{session}“ der Kampagne „{campaign}“";
        var date = Format(news.Date, GermanDate);
        var former = Format(news.FormerDate, GermanDate);

        return news.Kind switch
        {
            NotificationKind.SessionCreated => ($"Neue Session „{session}“", $"{subject} hat einen Termin: {date}."),
            NotificationKind.DateFixed => ($"„{session}“ hat einen Termin", $"{subject} hat einen Termin: {date}."),
            NotificationKind.SessionMoved => (
                $"„{session}“ wurde verschoben",
                $"{subject} wurde verschoben. Neuer Termin: {date}. Bisheriger Termin: {former}."),
            NotificationKind.SessionCancelled => (
                $"„{session}“ ist abgesagt",
                date is null ? $"{subject} ist abgesagt. Ihre Terminumfrage ist beendet." : $"{subject} findet nicht statt. Abgesagter Termin: {date}."),
            NotificationKind.PollOpened => (
                $"Terminumfrage für „{session}“",
                $"{subject} hat eine Terminumfrage. Öffne die Session, um die vorgeschlagenen Termine zu sehen."
                + (former is null ? string.Empty : $" Der bisherige Termin entfällt: {former}.")),
            _ => throw new InvalidOperationException($"There is no mail for {news.Kind}."),
        };
    }

    private static string? Format(LocalDateTime? date, LocalDateTimePattern pattern) =>
        date is { } value ? pattern.Format(value) : null;
}
