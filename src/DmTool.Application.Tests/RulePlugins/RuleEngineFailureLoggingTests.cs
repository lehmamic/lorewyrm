using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflow;
using DmTool.Application.RulePlugins;
using DmTool.Application.RulePlugins.Queries.ListRulePlugins;
using DmTool.Domain.Characters;
using Mediator;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Tests.RulePlugins;

public sealed class RuleEngineFailureLoggingTests
{
    private static readonly RuleEngineException Aborted = new(
        RuleEngineFailure.MemoryLimit,
        new RulePluginScript("hostile", "1.2.3", "1.0", ""),
        PluginOperation.ValidateStep,
        "exceeded the memory limit of 32 MB.");

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task LogsAnAbortOnceWithTheCharacterAndPassesItOn()
    {
        var character = CharacterId.New();

        var (level, message) = await LogOfAsync<CompleteCharacterWorkflowCommand, CharacterResponse>(
            new CompleteCharacterWorkflowCommand(character));

        Assert.Equal(LogLevel.Error, level);
        Assert.Equal(
            "Rule plugin hostile 1.2.3 aborted validateStep with MemoryLimit: exceeded the memory limit of 32 MB. "
            + $"(character {character.Value})",
            message);
    }

    [Fact]
    public async Task LogsAnAbortOfAMessageWithoutACharacter()
    {
        var (_, message) = await LogOfAsync<ListRulePluginsQuery, IReadOnlyList<RulePluginResponse>>(new ListRulePluginsQuery());

        Assert.StartsWith("Rule plugin hostile 1.2.3 aborted validateStep with MemoryLimit", message, StringComparison.Ordinal);
        Assert.EndsWith("(character (null))", message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task LogsNothingWhenThePluginAnswers()
    {
        var logger = new RecordingLogger<RuleEngineFailureLogging<ListRulePluginsQuery, IReadOnlyList<RulePluginResponse>>>();
        var behavior = new RuleEngineFailureLogging<ListRulePluginsQuery, IReadOnlyList<RulePluginResponse>>(logger);

        await behavior.Handle(new ListRulePluginsQuery(), (_, _) => ValueTask.FromResult<IReadOnlyList<RulePluginResponse>>([]), Token);

        Assert.Empty(logger.Entries);
    }

    private static async Task<(LogLevel Level, string Message)> LogOfAsync<TMessage, TResponse>(TMessage message)
        where TMessage : IMessage
    {
        var logger = new RecordingLogger<RuleEngineFailureLogging<TMessage, TResponse>>();
        var behavior = new RuleEngineFailureLogging<TMessage, TResponse>(logger);

        var thrown = await Assert.ThrowsAsync<RuleEngineException>(async () =>
            await behavior.Handle(message, (_, _) => throw Aborted, Token));

        Assert.Same(Aborted, thrown);
        Assert.Same(Aborted, Assert.Single(logger.Exceptions));
        return Assert.Single(logger.Entries);
    }
}
