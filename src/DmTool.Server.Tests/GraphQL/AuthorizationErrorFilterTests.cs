using System.Text.Json;
using DmTool.Application.Authorization;
using HotChocolate;
using DmTool.Server.GraphQL.Errors;
using HotChocolate.Execution;
using Microsoft.Extensions.DependencyInjection;

namespace DmTool.Server.Tests.GraphQL;

public sealed class AuthorizationErrorFilterTests
{
    [Theory]
    [InlineData("notFound", AuthorizationErrorFilter.NotFoundCode, "The campaign was not found.")]
    [InlineData("forbidden", AuthorizationErrorFilter.ForbiddenCode, "Not for players.")]
    public async Task MapsAuthorizationFailuresToErrorCodes(string field, string code, string message)
    {
        var executor = await new ServiceCollection()
            .AddGraphQLServer()
            .AddQueryType<FailingQuery>()
            .AddErrorFilter<AuthorizationErrorFilter>()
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
    }
}
