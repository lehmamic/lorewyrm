using DmTool.Application.Abstractions.Identity;
using DmTool.Domain.Users;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace DmTool.Server.Bff;

public static class BffEndpoints
{
    public static IEndpointRouteBuilder MapBff(this IEndpointRouteBuilder endpoints)
    {
        var bff = endpoints.MapGroup("/bff");

        bff.MapGet("/login", (string? returnUrl, string? locale) =>
                Results.Challenge(
                    LoginProperties(returnUrl, locale),
                    [OpenIdConnectDefaults.AuthenticationScheme]))
            .AllowAnonymous();

        bff.MapGet("/logout", (ICurrentUser user) =>
                user.IsAuthenticated
                    ? Results.SignOut(
                        new AuthenticationProperties { RedirectUri = "/" },
                        [CookieAuthenticationDefaults.AuthenticationScheme, OpenIdConnectDefaults.AuthenticationScheme])
                    : Results.LocalRedirect("/"))
            .AllowAnonymous();

        bff.MapGet("/user", (ICurrentUser user) =>
                new BffUserResponse(user.Subject, user.DisplayName, user.Email, user.Id.Value))
            .RequireAuthorization(policy => policy
                .AddAuthenticationSchemes(CookieAuthenticationDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser());

        return endpoints;
    }

    private static AuthenticationProperties LoginProperties(string? returnUrl, string? locale)
    {
        var properties = new AuthenticationProperties { RedirectUri = LocalUrlOrRoot(returnUrl) };

        if (UserPreferences.IsLocale(locale))
        {
            properties.SetParameter(OpenIdConnectParameterNames.UiLocales, locale);
        }

        return properties;
    }

    private static string LocalUrlOrRoot(string? returnUrl) =>
        returnUrl is not null
        && returnUrl.StartsWith('/')
        && !returnUrl.StartsWith("//")
        && !returnUrl.StartsWith("/\\")
        && Uri.IsWellFormedUriString(returnUrl, UriKind.Relative)
            ? returnUrl
            : "/";
}
