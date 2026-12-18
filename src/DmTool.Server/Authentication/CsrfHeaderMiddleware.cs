using DmTool.Server.Compendium;
using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Authentication;

internal sealed class CsrfHeaderMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-CSRF";

    private static readonly PathString[] ProtectedPaths = ["/graphql", ContentPackEndpoints.Prefix];

    public async Task InvokeAsync(HttpContext context)
    {
        if (IsCookieRequestToProtectedPath(context) && !context.Request.Headers.ContainsKey(HeaderName))
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsync($"The header '{HeaderName}' is required.");
            return;
        }

        await next(context);
    }

    private static bool IsCookieRequestToProtectedPath(HttpContext context) =>
        ProtectedPaths.Any(path => context.Request.Path.StartsWithSegments(path))
        && !context.Request.Headers.ContainsKey(HeaderNames.Authorization)
        && context.Request.Cookies.ContainsKey(ApiAuthenticationExtensions.SessionCookieName);
}
