using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing.Patterns;

namespace DmTool.Server.Authentication;

internal static class EndpointAuthorizationCheck
{
    private static readonly string[] ProtectedPrefixes = ["graphql", "mcp", "bff", "images", "admin", "api"];

    public static WebApplication AssertApiEndpointsAreProtected(this WebApplication app)
    {
        if (!app.Environment.IsDevelopment())
        {
            return app;
        }

        var unprotected = ((IEndpointRouteBuilder)app)
            .DataSources
            .SelectMany(source => source.Endpoints)
            .OfType<RouteEndpoint>()
            .Where(IsApiEndpoint)
            .Where(endpoint => endpoint.Metadata.GetMetadata<IAuthorizeData>() is null
                               && endpoint.Metadata.GetMetadata<IAllowAnonymous>() is null)
            .Select(endpoint => endpoint.RoutePattern.RawText)
            .ToArray();

        if (unprotected.Length > 0)
        {
            throw new InvalidOperationException(
                "These endpoints neither require authorization nor allow anonymous access: "
                + string.Join(", ", unprotected)
                + ". Add .RequireAuthorization(), or .AllowAnonymous() if the endpoint is deliberately public.");
        }

        return app;
    }

    private static bool IsApiEndpoint(RouteEndpoint endpoint) =>
        ProtectedPrefixes.Any(prefix =>
            RawPath(endpoint.RoutePattern).StartsWith(prefix, StringComparison.OrdinalIgnoreCase));

    private static string RawPath(RoutePattern pattern) => pattern.RawText?.TrimStart('/') ?? string.Empty;
}
