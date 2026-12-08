using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Authentication;

internal sealed class CsrfHeaderMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-CSRF";

    public async Task InvokeAsync(HttpContext context)
    {
        if (IsCookieRequestToGraphQL(context) && !context.Request.Headers.ContainsKey(HeaderName))
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsync($"The header '{HeaderName}' is required.");
            return;
        }

        await next(context);
    }

    private static bool IsCookieRequestToGraphQL(HttpContext context) =>
        context.Request.Path.StartsWithSegments("/graphql")
        && !context.Request.Headers.ContainsKey(HeaderNames.Authorization)
        && context.Request.Cookies.ContainsKey(ApiAuthenticationExtensions.SessionCookieName);
}
