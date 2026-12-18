using System.Text.Json;
using DmTool.Application.Users;
using DmTool.Application.Users.Queries.GetViewer;
using DmTool.Server.GraphQL;
using DmTool.Server.GraphQL.Users;
using HotChocolate;
using HotChocolate.Execution;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;

namespace DmTool.Server.Tests.GraphQL.Users;

public sealed class ViewerQueryTests
{
    [Fact]
    public async Task ReturnsTheSignedInUser()
    {
        var id = Guid.CreateVersion7();
        var mediator = Substitute.For<IMediator>();
        mediator.Send(Arg.Any<GetViewerQuery>(), Arg.Any<CancellationToken>())
            .Returns(new UserResponse(id, "Ada", "ada@example.com", true));

        var executor = await new ServiceCollection()
            .AddSingleton(mediator)
            .AddGraphQLServer()
            .AddQueryType<Query>()
            .AddTypeExtension<UserQueries>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync(
            "{ viewer { id displayName email isAdministrator } }", TestContext.Current.CancellationToken);
        var viewer = JsonDocument.Parse(result.ToJson()).RootElement.GetProperty("data").GetProperty("viewer");

        Assert.Equal(id.ToString(), viewer.GetProperty("id").GetString());
        Assert.Equal("Ada", viewer.GetProperty("displayName").GetString());
        Assert.Equal("ada@example.com", viewer.GetProperty("email").GetString());
        Assert.True(viewer.GetProperty("isAdministrator").GetBoolean());
    }
}
