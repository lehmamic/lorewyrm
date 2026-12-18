using DmTool.Server.Errors;
using ModelContextProtocol;

namespace DmTool.Server.Mcp;

internal static class McpErrors
{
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
