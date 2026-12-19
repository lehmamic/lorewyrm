using DmTool.Server.Compendium;
using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Authentication;

internal sealed class CsrfHeaderMiddleware(RequestDelegate next)
{
    public const string HeaderName = "X-CSRF";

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
        IsProtectedPath(context.Request)
        && !context.Request.Headers.ContainsKey(HeaderNames.Authorization)
        && context.Request.Cookies.ContainsKey(ApiAuthenticationExtensions.SessionCookieName);

    private static bool IsProtectedPath(HttpRequest request) =>
        request.Path.StartsWithSegments("/graphql")
        || (request.Path.StartsWithSegments(ContentPackEndpoints.Prefix) && !IsPageRequest(request));

    private static bool IsPageRequest(HttpRequest request) =>
        HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method);
}
