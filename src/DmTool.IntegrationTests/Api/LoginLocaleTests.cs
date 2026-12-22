using System.Net;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace DmTool.IntegrationTests.Api;

public sealed class LoginLocaleTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Theory]
    [InlineData("/bff/login?locale=de", "de")]
    [InlineData("/bff/login?returnUrl=%2Fworlds&locale=de-CH", "de-CH")]
    [InlineData("/bff/login", null)]
    [InlineData("/bff/login?locale=de%20en", null)]
    public async Task HandsTheLocaleToTheIdentityProvider(string url, string? expected)
    {
        var configuration = new OpenIdConnectConfiguration
        {
            Issuer = "https://auth.example.com/realms/test",
            AuthorizationEndpoint = "https://auth.example.com/realms/test/auth",
        };
        await using var server = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.PostConfigure<OpenIdConnectOptions>(OpenIdConnectDefaults.AuthenticationScheme, options =>
                options.ConfigurationManager =
                    new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration))));
        using var client = server.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync(url, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        var parameters = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.Equal(expected, parameters.TryGetValue("ui_locales", out var locales) ? locales.ToString() : null);
    }
}
