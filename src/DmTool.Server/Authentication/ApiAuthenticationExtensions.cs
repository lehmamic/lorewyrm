using DmTool.Application.Abstractions.Identity;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using ModelContextProtocol.AspNetCore.Authentication;

namespace DmTool.Server.Authentication;

public static class ApiAuthenticationExtensions
{
    public const string SessionCookieName = "dmtool.session";

    private static readonly TimeSpan SessionLifetime = TimeSpan.FromHours(10);

    public static TBuilder AddApiAuthentication<TBuilder>(this TBuilder builder)
        where TBuilder : IHostApplicationBuilder
    {
        var keycloak = builder.Configuration.GetSection(KeycloakOptions.SectionName).Get<KeycloakOptions>()
                       ?? new KeycloakOptions();

        Require(keycloak.Authority, nameof(KeycloakOptions.Authority));
        Require(keycloak.WebClientSecret, nameof(KeycloakOptions.WebClientSecret));

        var isDevelopment = builder.Environment.IsDevelopment();

        builder.Services
            .AddAuthentication(options =>
            {
                options.DefaultScheme = AuthenticationSchemes.CookieOrBearer;
                options.DefaultSignInScheme = CookieAuthenticationDefaults.AuthenticationScheme;
                options.DefaultSignOutScheme = CookieAuthenticationDefaults.AuthenticationScheme;

                // API requests are never redirected to the login: MCP clients find Keycloak through this 401.
                options.DefaultChallengeScheme = McpAuthenticationDefaults.AuthenticationScheme;
            })
            .AddPolicyScheme(AuthenticationSchemes.CookieOrBearer, "Cookie or bearer token", options =>
            {
                options.ForwardDefaultSelector = context =>
                    context.Request.Headers.Authorization.ToString()
                        .StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
                        ? JwtBearerDefaults.AuthenticationScheme
                        : CookieAuthenticationDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.Authority = keycloak.Authority;
                options.Audience = keycloak.Audience;
                options.MapInboundClaims = false;
                options.TokenValidationParameters.NameClaimType = KeycloakClaimNames.PreferredUsername;
                options.TokenValidationParameters.ClockSkew = TimeSpan.FromSeconds(30);
            })
            .AddCookie(options =>
            {
                options.Cookie.Name = SessionCookieName;
                options.Cookie.HttpOnly = true;
                options.Cookie.SameSite = SameSiteMode.Strict;
                options.Cookie.SecurePolicy = isDevelopment ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
                options.ExpireTimeSpan = SessionLifetime;
                options.SlidingExpiration = true;

                options.Events.OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
                options.Events.OnRedirectToAccessDenied = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };
            })
            .AddOpenIdConnect(options =>
            {
                options.Authority = keycloak.Authority;
                options.ClientId = keycloak.WebClientId;
                options.ClientSecret = keycloak.WebClientSecret;
                options.ResponseType = OpenIdConnectResponseType.Code;
                // Query instead of form_post: the correlation cookies can stay SameSite=Lax, which plain http on localhost needs.
                options.ResponseMode = OpenIdConnectResponseMode.Query;
                options.CorrelationCookie.SameSite = SameSiteMode.Lax;
                options.NonceCookie.SameSite = SameSiteMode.Lax;
                options.UsePkce = true;
                options.SaveTokens = true;
                options.MapInboundClaims = false;
                options.GetClaimsFromUserInfoEndpoint = true;
                options.TokenValidationParameters.NameClaimType = KeycloakClaimNames.PreferredUsername;

                options.Scope.Clear();
                options.Scope.Add(OpenIdConnectScope.OpenId);
                options.Scope.Add(OpenIdConnectScope.OpenIdProfile);
                options.Scope.Add(OpenIdConnectScope.Email);

                options.Events.OnRedirectToIdentityProvider = context =>
                {
                    context.ProtocolMessage.UiLocales =
                        context.Properties.GetParameter<string>(OpenIdConnectParameterNames.UiLocales);
                    return Task.CompletedTask;
                };
            })
            .AddMcp(options =>
            {
                options.ResourceMetadata = new()
                {
                    AuthorizationServers = { keycloak.Authority },
                    ScopesSupported = ["openid", "profile", "email", keycloak.Audience],
                };
            });

        builder.Services.AddAuthorization();

        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUser, HttpContextCurrentUser>();

        return builder;
    }

    private static void Require(string value, string name)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new InvalidOperationException(
                $"'{KeycloakOptions.SectionName}:{name}' is not configured. The Aspire app host supplies it; when running "
                + "the server on its own, set it with dotnet user-secrets or as an environment variable.");
        }
    }
}
