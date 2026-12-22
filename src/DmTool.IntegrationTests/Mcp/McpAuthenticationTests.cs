using System.Net;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using DmTool.IntegrationTests.Api;
using DmTool.IntegrationTests.Compendium;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using ModelContextProtocol.AspNetCore.Authentication;

namespace DmTool.IntegrationTests.Mcp;

public sealed class McpAuthenticationTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string Issuer = "https://auth.example.com/realms/test";
    private const string Audience = "lorewyrm-api";
    private const string CookieOrBearer = "CookieOrBearer";

    private static readonly SymmetricSecurityKey TrustedKey = new(Encoding.UTF8.GetBytes("a-signing-key-only-for-these-tests!"));
    private static readonly SymmetricSecurityKey ForeignKey = new(Encoding.UTF8.GetBytes("another-key-the-server-never-trusts"));

    [Fact]
    public async Task AValidTokenSignsTheUserIn()
    {
        await using var server = CreateServer();
        var subject = Guid.NewGuid().ToString();
        using var client = CreateClient(server, TokenFor(subject));

        var viewer = await client.CallToolAsync("get_viewer", new { });

        Assert.Equal(
            ("Ada", $"{subject}@example.com"),
            (viewer.GetProperty("displayName").GetString(), viewer.GetProperty("email").GetString()));
    }

    [Fact]
    public async Task EveryOtherTokenIsRefused()
    {
        await using var server = CreateServer();
        var subject = Guid.NewGuid().ToString();
        var refused = new Dictionary<string, string?>
        {
            ["none"] = null,
            ["garbage"] = "not-a-token",
            ["wrong signature"] = TokenFor(subject, key: ForeignKey),
            ["wrong audience"] = TokenFor(subject, audience: "account"),
            ["wrong issuer"] = TokenFor(subject, issuer: "https://auth.example.com/realms/other"),
            ["expired"] = TokenFor(subject, lifetime: TimeSpan.FromMinutes(-5)),
        };

        foreach (var (reason, token) in refused)
        {
            using var client = CreateClient(server, token);
            using var response = await client.PostMcpAsync("tools/call", new { name = "get_viewer", arguments = new { } });

            Assert.True(response.StatusCode == HttpStatusCode.Unauthorized, $"{reason}: {response.StatusCode}");
            Assert.Contains("resource_metadata", response.Headers.WwwAuthenticate.ToString(), StringComparison.Ordinal);
        }
    }

    [Theory]
    [InlineData("GET")]
    [InlineData("DELETE")]
    public async Task OnlyPostIsServedAndEveryMethodNeedsAToken(string method)
    {
        await using var server = CreateServer();
        using var anonymous = CreateClient(server, token: null);
        using var signedIn = CreateClient(server, TokenFor(Guid.NewGuid().ToString()));

        using var challenge = await SendAsync(anonymous, method);
        using var refusal = await SendAsync(signedIn, method);

        Assert.Equal(HttpStatusCode.Unauthorized, challenge.StatusCode);
        Assert.Contains("resource_metadata", challenge.Headers.WwwAuthenticate.ToString(), StringComparison.Ordinal);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, refusal.StatusCode);
        Assert.Equal(["POST"], refusal.Content.Headers.Allow);
    }

    private WebApplicationFactory<Program> CreateServer() =>
        factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.PostConfigure<AuthenticationOptions>(options =>
            {
                options.DefaultScheme = CookieOrBearer;
                options.DefaultChallengeScheme = McpAuthenticationDefaults.AuthenticationScheme;
            });
            services.Configure<JwtBearerOptions>(
                JwtBearerDefaults.AuthenticationScheme,
                options => options.Configuration = new OpenIdConnectConfiguration { Issuer = Issuer, SigningKeys = { TrustedKey } });
        }));

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, string method)
    {
        using var request = new HttpRequestMessage(new HttpMethod(method), "/mcp");
        request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("text/event-stream"));

        return await client.SendAsync(request, TestContext.Current.CancellationToken);
    }

    private static HttpClient CreateClient(WebApplicationFactory<Program> server, string? token)
    {
        var client = server.CreateClient();
        client.DefaultRequestHeaders.Authorization = token is null ? null : new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static string TokenFor(
        string subject, SecurityKey? key = null, string audience = Audience, string issuer = Issuer, TimeSpan? lifetime = null)
    {
        var expires = TimeProvider.System.GetUtcNow().UtcDateTime + (lifetime ?? TimeSpan.FromMinutes(5));

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            IssuedAt = expires.AddMinutes(-10),
            NotBefore = expires.AddMinutes(-10),
            Expires = expires,
            Subject = new ClaimsIdentity([new("sub", subject), new("name", "Ada"), new("email", $"{subject}@example.com")]),
            SigningCredentials = new SigningCredentials(key ?? TrustedKey, SecurityAlgorithms.HmacSha256),
        });
    }
}
