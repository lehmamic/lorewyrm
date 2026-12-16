using DmTool.Application.Authorization;
using DmTool.Domain;
using DmTool.Server.Mcp;
using ModelContextProtocol;

namespace DmTool.Server.Tests.Mcp;

public sealed class McpErrorsTests
{
    [Fact]
    public async Task TurnsAccessDeniedIntoAReadableToolError()
    {
        var exception = await Assert.ThrowsAsync<McpException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new AccessDeniedException("Not for players.")));

        Assert.Equal("Not allowed: Not for players.", exception.Message);
    }

    [Fact]
    public async Task TurnsNotFoundIntoAReadableToolError()
    {
        var exception = await Assert.ThrowsAsync<McpException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new ResourceNotFoundException("world")));

        Assert.Equal("Not found: The world was not found.", exception.Message);
    }

    [Fact]
    public async Task PassesDomainMessagesThrough()
    {
        var exception = await Assert.ThrowsAsync<McpException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new DomainException("The start level must be between 1 and 20.")));

        Assert.Equal("The start level must be between 1 and 20.", exception.Message);
    }

    [Fact]
    public async Task ReturnsSuccessfulResults() =>
        Assert.Equal("ok", await McpErrors.TranslateAsync(() => ValueTask.FromResult("ok")));

    [Fact]
    public async Task LetsOtherExceptionsThrough() =>
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new InvalidOperationException()));
}
