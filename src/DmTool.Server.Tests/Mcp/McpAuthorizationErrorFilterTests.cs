using DmTool.Application.Authorization;
using DmTool.Server.Mcp;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;

namespace DmTool.Server.Tests.Mcp;

public sealed class McpAuthorizationErrorFilterTests
{
    [Fact]
    public async Task TurnsAccessDeniedIntoAReadableToolError()
    {
        var result = await InvokeAsync(() => throw new AccessDeniedException("Not for players."));

        Assert.True(result.IsError);
        Assert.Equal("Not allowed: Not for players.", Text(result));
    }

    [Fact]
    public async Task TurnsNotFoundIntoAReadableToolError()
    {
        var result = await InvokeAsync(() => throw new ResourceNotFoundException("world"));

        Assert.True(result.IsError);
        Assert.Equal("Not found: The world was not found.", Text(result));
    }

    [Fact]
    public async Task PassesSuccessfulResultsThrough()
    {
        var expected = new CallToolResult { Content = [new TextContentBlock { Text = "ok" }] };

        Assert.Same(expected, await InvokeAsync(() => expected));
    }

    [Fact]
    public async Task LetsOtherExceptionsThrough() =>
        await Assert.ThrowsAsync<InvalidOperationException>(async () =>
            await InvokeAsync(() => throw new InvalidOperationException()));

    private static ValueTask<CallToolResult> InvokeAsync(Func<CallToolResult> tool) =>
        McpAuthorizationErrorFilter.Apply((_, _) => ValueTask.FromResult(tool()))(null!, CancellationToken.None);

    private static string? Text(CallToolResult result) => Assert.IsType<TextContentBlock>(Assert.Single(result.Content)).Text;
}
