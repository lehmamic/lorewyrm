using DmTool.Application.Authorization;
using DmTool.Domain;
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
        catch (ResourceNotFoundException exception)
        {
            throw new McpException($"Not found: {exception.Message}", exception);
        }
        catch (AccessDeniedException exception)
        {
            throw new McpException($"Not allowed: {exception.Message}", exception);
        }
        catch (DomainException exception)
        {
            throw new McpException(exception.Message, exception);
        }
    }
}
