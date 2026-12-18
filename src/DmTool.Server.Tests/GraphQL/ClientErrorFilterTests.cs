using System.Text.Json;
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
        var executor = await new ServiceCollection()
            .AddGraphQLServer()
            .AddQueryType<FailingQuery>()
            .AddErrorFilter<ClientErrorFilter>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync($"{{ {field} }}", TestContext.Current.CancellationToken);
        var error = JsonDocument.Parse(result.ToJson()).RootElement.GetProperty("errors")[0];

        Assert.Equal(message, error.GetProperty("message").GetString());
        Assert.Equal(code, error.GetProperty("extensions").GetProperty("code").GetString());
    }

    public sealed class FailingQuery
    {
        public string NotFound() => throw new ResourceNotFoundException("campaign");

        public string Forbidden() => throw new AccessDeniedException("Not for players.");

        public string Rule() => RuleSystemCatalog.Get(RuleSystemId.From("chess")).Id.Value;

        public string Input() => throw new InvalidInputException("The cursor is invalid.");
    }
}
