#if DEBUG
using Microsoft.Extensions.Configuration;

namespace DmTool.AppHost;

// Set by tooling/verify: a throwaway stack beside the one of the developer, with a sign-in of its own.
internal sealed record VerificationSettings(
    string Issuer, string WebFolder, int WebPort, int ServerPort, int MongoPort, int SmtpPort, int MailpitPort)
{
    public string WebUrl => $"http://localhost:{WebPort}";

    // See tooling/verify/studio-release.ts
    public string StudioReleaseUrl => $"{Issuer}/verify/studio-release";

    public static VerificationSettings? From(IConfiguration configuration) =>
        configuration.GetSection("Verify").Get<VerificationSettings>();
}
#endif
