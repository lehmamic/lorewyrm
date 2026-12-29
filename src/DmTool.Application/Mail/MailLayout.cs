using System.Net;
using DmTool.Application.Abstractions.Mail;

namespace DmTool.Application.Mail;

internal static class MailLayout
{
    public const string LogoPath = "/mail/lorewyrm-logo.png";

    public static MailMessage Render(
        string to, MailContent content, PublicAddress address, MailCalendar? calendar = null) =>
        new(to, content.Subject, RenderText(content), RenderHtml(content, address), calendar);

    private static string RenderText(MailContent content) =>
        $"""
        {content.Heading}

        {content.Body}

        {content.ButtonLabel}:
        {content.ButtonUrl}

        --
        Lorewyrm
        {content.Footer}{SettingsText(content.Settings)}

        """;

    private static string RenderHtml(MailContent content, PublicAddress address)
    {
        var url = Encode(content.ButtonUrl);

        return $$"""
            <!doctype html>
            <html lang="{{MailLanguages.Code(content.Language)}}">
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1">
              <meta name="color-scheme" content="light dark">
              <meta name="supported-color-schemes" content="light dark">
              <title>{{Encode(content.Subject)}}</title>
              <style>
                @media (max-width: 480px) {
                  .page { padding: 16px 12px !important; }
                  .pad { padding-left: 24px !important; padding-right: 24px !important; }
                }
                @media (prefers-color-scheme: dark) {
                  .page { background-color: #0b1020 !important; }
                  .card { background-color: #111827 !important; border-color: #243044 !important; }
                  .text { color: #e5e9f0 !important; }
                  .muted { color: #b4bfcf !important; }
                  .link { color: #818cf8 !important; }
                  .line { border-color: #243044 !important; }
                }
              </style>
            </head>
            <body class="page" style="margin:0;padding:0;background-color:#f1f5f9;">
              <div style="display:none;max-height:0;overflow:hidden;">{{Encode(content.Body)}}</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td class="page" align="center" style="padding:40px 16px;background-color:#f1f5f9;">
                    <table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;border-collapse:separate;overflow:hidden;font-family:Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
                      <tr>
                        <td class="pad" bgcolor="#4f46e5" style="padding:24px 40px;background-color:#4f46e5;background-image:linear-gradient(135deg,#2563eb 0%,#4f46e5 50%,#9333ea 100%);border-radius:11px 11px 0 0;">
                          <img src="{{Encode(address.LinkTo(LogoPath))}}" alt="Lorewyrm" width="150" height="40" style="display:block;border:0;color:#ffffff;font-size:20px;font-weight:600;">
                        </td>
                      </tr>
                      <tr>
                        <td class="pad" style="padding:40px 40px 32px;">
                          <h1 class="text" style="margin:0 0 16px;font-size:24px;line-height:32px;font-weight:600;color:#0f172a;overflow-wrap:anywhere;">{{Encode(content.Heading)}}</h1>
                          <p class="text" style="margin:0 0 32px;font-size:16px;line-height:24px;color:#0f172a;overflow-wrap:anywhere;">{{Encode(content.Body)}}</p>
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                              <td bgcolor="#4f46e5" style="border-radius:8px;background-color:#4f46e5;">
                                <a href="{{url}}" style="display:inline-block;padding:12px 24px;font-size:16px;line-height:24px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">{{Encode(content.ButtonLabel)}}</a>
                              </td>
                            </tr>
                          </table>
                          <p class="muted" style="margin:32px 0 0;font-size:14px;line-height:20px;color:#475569;">{{Encode(content.LinkHint)}}<br><a class="link" href="{{url}}" style="color:#4f46e5;word-break:break-all;">{{url}}</a></p>
                        </td>
                      </tr>
                      <tr>
                        <td class="pad line" style="padding:24px 40px;border-top:1px solid #e2e8f0;">
                          <p class="muted" style="margin:0;font-size:14px;line-height:20px;color:#475569;">{{Encode(content.Footer)}}{{SettingsHtml(content.Settings)}}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
            """;
    }

    private static string SettingsText(MailLink? settings) =>
        settings is null ? string.Empty : $"\n\n{settings.Label}:\n{settings.Url}";

    private static string SettingsHtml(MailLink? settings) =>
        settings is null
            ? string.Empty
            : $"<br><a class=\"link\" href=\"{Encode(settings.Url)}\" style=\"color:#4f46e5;\">{Encode(settings.Label)}</a>";

    private static string Encode(string value) => WebUtility.HtmlEncode(value);
}
