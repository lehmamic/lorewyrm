using System.Text.Json;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Domain.RuleSystems;
using HotChocolate;
using DmTool.Server.GraphQL.Errors;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.Server.Tests.GraphQL;

public sealed class ClientErrorFilterTests
{
    [Theory]
    [InlineData("notFound", ClientErrorFilter.NotFoundCode, "The campaign was not found.")]
    [InlineData("forbidden", ClientErrorFilter.ForbiddenCode, "Not for players.")]
    [InlineData("rule", ClientErrorFilter.InvalidCode, "The rule system 'chess' is unknown.")]
    [InlineData("input", ClientErrorFilter.InvalidCode, "The cursor is invalid.")]
    public async Task MapsFailuresToErrorCodes(string field, string code, string message)
    {
        var error = (await ExecuteAsync(field)).GetProperty("errors")[0];

        Assert.Equal(message, error.GetProperty("message").GetString());
        Assert.Equal(code, error.GetProperty("extensions").GetProperty("code").GetString());
    }

    [Fact]
    public async Task TellsWhichRulePluginAbortedWithoutTheReason()
    {
        var response = await ExecuteAsync("aborted");

        var error = response.GetProperty("errors")[0];
        Assert.Equal(
            "The rule plugin Hostile Rules 1.2.3 could not finish the check. This is not because of your input. Nothing was changed.",
            error.GetProperty("message").GetString());
        var extensions = error.GetProperty("extensions");
        Assert.Equal(ClientErrorFilter.RulePluginFailedCode, extensions.GetProperty("code").GetString());
        var plugin = extensions.GetProperty("plugin");
        Assert.Equal(("hostile", "1.2.3"), (plugin.GetProperty("id").GetString(), plugin.GetProperty("version").GetString()));
        Assert.Equal(
            ("Hostile Rules", "Feindliche Regeln"),
            (plugin.GetProperty("name").GetProperty("en").GetString(), plugin.GetProperty("name").GetProperty("de").GetString()));
        Assert.DoesNotContain("memory limit", response.GetRawText(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("unsupported", "The rule plugin Hostile Rules 1.2.3 does not support this. Nothing was changed.")]
    [InlineData(
        "missingEntry",
        "The rule plugin Hostile Rules 1.2.3 could not find an entry that it needs. Check the ids of the entries. Nothing was changed.")]
    public async Task DoesNotRuleOutTheInputWhenItCanBeTheCause(string field, string message)
    {
        var response = await ExecuteAsync(field);

        var error = response.GetProperty("errors")[0];
        Assert.Equal(message, error.GetProperty("message").GetString());
        var extensions = error.GetProperty("extensions");
        Assert.Equal(ClientErrorFilter.RulePluginFailedCode, extensions.GetProperty("code").GetString());
        Assert.Equal("hostile", extensions.GetProperty("plugin").GetProperty("id").GetString());
        Assert.DoesNotContain("internal reason", response.GetRawText(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task LeavesAnUnknownFailureWithoutACode()
    {
        var error = (await ExecuteAsync("unknown")).GetProperty("errors")[0];

        Assert.False(error.TryGetProperty("extensions", out var extensions) && extensions.TryGetProperty("code", out _));
    }

    private static async Task<JsonElement> ExecuteAsync(string field)
    {
        var executor = await new ServiceCollection()
            .AddGraphQLServer()
            .AddQueryType<FailingQuery>()
            .AddErrorFilter<ClientErrorFilter>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync($"{{ {field} }}", TestContext.Current.CancellationToken);

        return JsonDocument.Parse(result.ToJson()).RootElement.Clone();
    }

    public sealed class FailingQuery
    {
        public string Aborted() => throw Failed(RuleEngineFailure.MemoryLimit, "exceeded the memory limit of 32 MB.");

        public string Unsupported() => throw Failed(RuleEngineFailure.UnsupportedOperation, "internal reason");

        public string MissingEntry() => throw Failed(RuleEngineFailure.MissingEntry, "internal reason");

        public string Unknown() => throw new InvalidOperationException("Not for clients.");

        public string NotFound() => throw new ResourceNotFoundException("campaign");

        public string Forbidden() => throw new AccessDeniedException("Not for players.");

        public string Rule() => RuleSystemCatalog.Get(RuleSystemId.From("chess")).Id.Value;

        public string Input() => throw new InvalidInputException("The cursor is invalid.");

        private static RuleEngineException Failed(RuleEngineFailure failure, string reason) => new(
            failure,
            new RulePluginScript("hostile", "1.2.3", "1.0", "")
            {
                Name = new Dictionary<string, string> { ["en"] = "Hostile Rules", ["de"] = "Feindliche Regeln" },
            },
            PluginOperation.ValidateStep,
            reason);
    }
}
