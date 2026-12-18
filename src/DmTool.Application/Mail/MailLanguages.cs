namespace DmTool.Application.Mail;

internal static class MailLanguages
{
    public static MailLanguage From(string? locale) =>
        locale?.Split('-', '_')[0].Trim().ToLowerInvariant() == "de" ? MailLanguage.German : MailLanguage.English;

    public static string Code(MailLanguage language) => language == MailLanguage.German ? "de" : "en";
}
