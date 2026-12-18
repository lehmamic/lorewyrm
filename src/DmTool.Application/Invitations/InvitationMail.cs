using DmTool.Application.Mail;
using DmTool.Domain.Authorization;

namespace DmTool.Application.Invitations;

internal static class InvitationMail
{
    public static MailContent ToCampaign(
        MailLanguage language, string? invitedBy, string campaign, CampaignRole role, string link)
    {
        var inviter = SingleLine(invitedBy);
        var name = SingleLine(campaign);
        var isGameMaster = role == CampaignRole.GameMaster;

        return language == MailLanguage.German
            ? German(
                inviter is null ? $"Einladung zur Kampagne „{name}“" : $"{inviter} lädt dich zur Kampagne „{name}“ ein",
                isGameMaster
                    ? $"Du bist eingeladen, die Kampagne „{name}“ mitzuleiten."
                    : $"Du bist eingeladen, in der Kampagne „{name}“ mitzuspielen.",
                link)
            : English(
                inviter is null ? $"Invitation to the campaign “{name}”" : $"{inviter} invites you to the campaign “{name}”",
                $"You are invited to join the campaign “{name}” as a {(isGameMaster ? "game master" : "player")}.",
                link);
    }

    public static MailContent ToWorld(MailLanguage language, string? invitedBy, string world, string link)
    {
        var inviter = SingleLine(invitedBy);
        var name = SingleLine(world);

        return language == MailLanguage.German
            ? German(
                inviter is null ? $"Einladung zur Welt „{name}“" : $"{inviter} lädt dich zur Welt „{name}“ ein",
                $"Du bist eingeladen, am Wiki der Welt „{name}“ mitzuschreiben.",
                link)
            : English(
                inviter is null ? $"Invitation to the world “{name}”" : $"{inviter} invites you to the world “{name}”",
                $"You are invited to write in the wiki of the world “{name}” as a contributor.",
                link);
    }

    private static MailContent English(string title, string body, string link) =>
        new(
            MailLanguage.English,
            title,
            title,
            body,
            "Open invitation",
            link,
            "If the button does not work, open this link:",
            "Lorewyrm is a tool for tabletop role-playing campaigns. If you did not expect this invitation, ignore this mail.");

    private static MailContent German(string title, string body, string link) =>
        new(
            MailLanguage.German,
            title,
            title,
            body,
            "Einladung öffnen",
            link,
            "Falls der Button nicht funktioniert, öffne diesen Link:",
            "Lorewyrm ist ein Werkzeug für Pen-&-Paper-Kampagnen. Falls du diese Einladung nicht erwartet hast, ignoriere diese Mail.");

    private static string? SingleLine(string? text)
    {
        var cleaned = string.Join(
            ' ',
            string.Concat((text ?? string.Empty).Select(character => char.IsControl(character) ? ' ' : character))
                .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return cleaned.Length == 0 ? null : cleaned;
    }
}
