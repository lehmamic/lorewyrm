namespace DmTool.Application.Mail;

internal static class MailText
{
    public static string LinkHint(MailLanguage language) =>
        language == MailLanguage.German
            ? "Falls der Button nicht funktioniert, öffne diesen Link:"
            : "If the button does not work, open this link:";

    public static string? SingleLine(string? text)
    {
        var cleaned = string.Join(
            ' ',
            string.Concat((text ?? string.Empty).Select(character => char.IsControl(character) ? ' ' : character))
                .Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

        return cleaned.Length == 0 ? null : cleaned;
    }
}
