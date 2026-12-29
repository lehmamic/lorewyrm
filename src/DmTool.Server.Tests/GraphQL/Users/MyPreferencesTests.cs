using System.Text.Json;
using DmTool.Application.Users;
using DmTool.Application.Users.Queries.GetMyPreferences;
using DmTool.Domain.Notifications;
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
    [InlineData(UserTheme.Light, "de", true, MeasurementSystem.Metric, PaperFormat.Letter, "LIGHT", "METRIC", "LETTER")]
    [InlineData(null, null, null, null, PaperFormat.A4, null, null, "A4")]
    [InlineData(null, null, null, null, null, null, null, null)]
    public async Task ReturnsThePreferencesOfTheViewer(
        UserTheme? theme,
        string? locale,
        bool? studioHintDismissed,
        MeasurementSystem? measurementSystem,
        PaperFormat? paperFormat,
        string? expectedTheme,
        string? expectedMeasurementSystem,
        string? expectedPaperFormat)
    {
        var mediator = Substitute.For<IMediator>();
        mediator.Send(Arg.Any<GetMyPreferencesQuery>(), Arg.Any<CancellationToken>())
            .Returns(new UserPreferencesResponse(theme, locale, studioHintDismissed, measurementSystem, paperFormat, [NotificationKind.SessionMoved]));

        var executor = await new ServiceCollection()
            .AddSingleton(mediator)
            .AddGraphQLServer()
            .AddQueryType<Query>()
            .AddTypeExtension<UserQueries>()
            .BuildRequestExecutorAsync(cancellationToken: TestContext.Current.CancellationToken);

        var result = await executor.ExecuteAsync(
            "{ myPreferences { theme locale studioHintDismissed measurementSystem paperFormat mutedMails } }",
            TestContext.Current.CancellationToken);
        var preferences = JsonDocument.Parse(result.ToJson()).RootElement.GetProperty("data").GetProperty("myPreferences");

        Assert.Equal(expectedTheme, preferences.GetProperty("theme").GetString());
        Assert.Equal(locale, preferences.GetProperty("locale").GetString());
        Assert.Equal(studioHintDismissed, preferences.GetProperty("studioHintDismissed").Deserialize<bool?>());
        Assert.Equal(expectedMeasurementSystem, preferences.GetProperty("measurementSystem").GetString());
        Assert.Equal(expectedPaperFormat, preferences.GetProperty("paperFormat").GetString());
        Assert.Equal("SESSION_MOVED", Assert.Single(preferences.GetProperty("mutedMails").EnumerateArray()).GetString());
    }
}
