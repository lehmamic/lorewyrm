using Microsoft.Net.Http.Headers;

namespace DmTool.Server.Mcp;

internal static class McpEndpoints
{
    public const string Path = "/mcp";

    public static IEndpointRouteBuilder MapMcpEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapMcp(Path).RequireAuthorization();

        // Stateless MCP maps only POST. Without this, the fallback answers a client that opens a stream with index.html.
        app.MapMethods(Path, [HttpMethods.Get, HttpMethods.Delete], RefuseMethod).RequireAuthorization();

        return app;
    }

    private static IResult RefuseMethod(HttpContext context)
    {
        context.Response.Headers[HeaderNames.Allow] = HttpMethods.Post;

        return Results.StatusCode(StatusCodes.Status405MethodNotAllowed);
    }
}
