using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.RuleSystems;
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
            McpErrors.TranslateAsync<string>(() => ValueTask.FromResult(RuleSystemCatalog.Get(RuleSystemId.From("chess")).Id.Value)));

        Assert.Equal("The rule system 'chess' is unknown.", exception.Message);
    }

    [Fact]
    public async Task PassesUseCaseMessagesThrough()
    {
        var exception = await Assert.ThrowsAsync<McpException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new InvalidInputException("The cursor is invalid.")));

        Assert.Equal("The cursor is invalid.", exception.Message);
    }

    [Fact]
    public async Task ReturnsSuccessfulResults() =>
        Assert.Equal("ok", await McpErrors.TranslateAsync(() => ValueTask.FromResult("ok")));

    [Fact]
    public async Task LetsOtherExceptionsThrough() =>
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            McpErrors.TranslateAsync<string>(() => throw new InvalidOperationException()));
}
