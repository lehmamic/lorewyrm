using System.Text.Json;
using DmTool.Server.Errors;
using ModelContextProtocol;

namespace DmTool.Server.Mcp;

internal static class McpErrors
{
    // An argument of the wrong form fails before the tool runs, else the answer says nothing about it
    public static IMcpServerBuilder WithArgumentErrors(this IMcpServerBuilder server) =>
        server.WithRequestFilters(filters => filters.AddCallToolFilter(next => async (request, cancellationToken) =>
        {
            try
            {
                return await next(request, cancellationToken);
            }
            catch (JsonException exception)
            {
                throw new McpException($"An argument has the wrong form: {exception.Message}", exception);
            }
        }));

    public static async Task<T> TranslateAsync<T>(Func<ValueTask<T>> invoke)
    {
        try
        {
            return await invoke();
        }
        catch (Exception exception) when (ClientErrors.Find(exception) is { } error)
        {
            throw new McpException(MessageOf(error), exception);
        }
    }

    private static string MessageOf(ClientError error) =>
        error.Kind switch
        {
            ClientErrorKind.NotFound => $"Not found: {error.Message}",
            ClientErrorKind.Forbidden => $"Not allowed: {error.Message}",
            _ => error.Message,
        };
}
