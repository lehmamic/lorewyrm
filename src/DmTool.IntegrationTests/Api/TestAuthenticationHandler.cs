using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DmTool.IntegrationTests.Api;

internal sealed class TestAuthenticationHandler(
    IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,
    UrlEncoder encoder)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Test";
    public const string SubjectHeader = "X-Test-Subject";
    public const string NameHeader = "X-Test-Name";
    public const string EmailVerifiedHeader = "X-Test-Email-Verified";
    public const string RealmRoleHeader = "X-Test-Realm-Role";

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var subject = Request.Headers[SubjectHeader].FirstOrDefault() ?? BearerSubject();

        if (subject is null)
        {
            return Task.FromResult(AuthenticateResult.NoResult());
        }

        var identity = new ClaimsIdentity(
            [
                new Claim("sub", subject),
                new Claim("name", Request.Headers[NameHeader].ToString()),
                new Claim("email", $"{subject}@example.com"),
            ],
            SchemeName);

        if (Request.Headers.TryGetValue(EmailVerifiedHeader, out var verified))
        {
            identity.AddClaim(new Claim("email_verified", verified.ToString()));
        }

        if (Request.Headers.TryGetValue(RealmRoleHeader, out var role))
        {
            identity.AddClaim(new Claim("realm_access", JsonSerializer.Serialize(new { roles = new[] { role.ToString() } })));
        }

        return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName)));
    }

    private string? BearerSubject() =>
        AuthenticationHeaderValue.TryParse(Request.Headers.Authorization, out var header) && header.Scheme == "Bearer"
            ? header.Parameter
            : null;
}
