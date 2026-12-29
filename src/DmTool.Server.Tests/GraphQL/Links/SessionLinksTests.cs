using DmTool.Application.Abstractions.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Server.GraphQL;
using HotChocolate.Execution;
using HotChocolate.Types.Relay;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Server.Tests.GraphQL.Links;

public sealed class SessionLinksTests
{
    [Fact]
    public async Task ABackgroundJobBuildsLinksWithTheIdsOfTheApi()
    {
        var token = TestContext.Current.CancellationToken;
        var builder = Host.CreateApplicationBuilder();
        builder.AddApiGraphQL();
        await using var services = builder.Services.BuildServiceProvider();
        var links = services.GetRequiredService<ISessionLinks>();
        var (campaign, session) = (CampaignId.New(), SessionId.New());

        var path = await links.ToSessionAsync(campaign, session, token);

        var parts = path.Split('/').Select(Uri.UnescapeDataString).ToArray();
        Assert.Equal(["", "campaigns", parts[2], "sessions", parts[4]], parts);
        var ids = (await services.GetRequiredService<IRequestExecutorProvider>().GetExecutorAsync(cancellationToken: token))
            .Schema.Services.GetRequiredService<INodeIdSerializer>();
        Assert.Equal(campaign, ids.Parse(parts[2], typeof(CampaignId)).InternalId);
        Assert.Equal(session, ids.Parse(parts[4], typeof(SessionId)).InternalId);
        Assert.Equal(path[..path.LastIndexOf('/')], await links.ToSessionsAsync(campaign, token));
    }
}
