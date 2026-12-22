using System.Text.Json;
using DmTool.Application.Users;
using DmTool.Application.Users.Queries.GetMyPreferences;
using DmTool.Domain.Users;
using DmTool.Server.GraphQL;
using DmTool.Server.GraphQL.Users;
using HotChocolate;
using HotChocolate.Execution;
using Mediator;
using Microsoft.Extensions.DependencyInjection;
using NSubstitute;

namespace DmTool.Server.Tests.GraphQL.Users;

public sealed class MyPreferencesTests
{
    [Theory]
    [InlineData(UserTheme.Light, "de", true, "LIGHT")]
    [InlineData(null, null, null, null)]
    public async Task ReturnsThePreferencesOfTheViewer(
        UserTheme? theme, string? locale, bool? studioHintDismissed, string? expectedTheme)
    {
        var mediator = Substitute.For<IMediator>();
        mediator.Send(Arg.Any<GetMyPreferencesQuery>(), Arg.Any<CancellationToken>())
            .Returns(new UserPreferencesResponse(theme, locale, studioHintDismissed));

        var executor = await new ServiceCollection()
            .AddSingleton(mediator)
            .AddGraphQLServer()
            .AddQueryType<Query>()
            .AddTypeExtension<UserQueries>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync(
            "{ myPreferences { theme locale studioHintDismissed } }", TestContext.Current.CancellationToken);
        var preferences = JsonDocument.Parse(result.ToJson()).RootElement.GetProperty("data").GetProperty("myPreferences");

        Assert.Equal(expectedTheme, preferences.GetProperty("theme").GetString());
        Assert.Equal(locale, preferences.GetProperty("locale").GetString());
        Assert.Equal(studioHintDismissed, preferences.GetProperty("studioHintDismissed").Deserialize<bool?>());
    }
}
