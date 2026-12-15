using DmTool.Application.Authorization;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

internal static class McpAuthorizationErrorFilter
{
    public static McpRequestHandler<CallToolRequestParams, CallToolResult> Apply(
        McpRequestHandler<CallToolRequestParams, CallToolResult> next) =>
        async (request, cancellationToken) =>
        {
            try
            {
                return await next(request, cancellationToken);
            }
            catch (ResourceNotFoundException exception)
            {
                return Error($"Not found: {exception.Message}");
            }
            catch (AccessDeniedException exception)
            {
                return Error($"Not allowed: {exception.Message}");
            }
        };

    internal static CallToolResult Error(string message) =>
        new() { IsError = true, Content = [new TextContentBlock { Text = message }] };
}
