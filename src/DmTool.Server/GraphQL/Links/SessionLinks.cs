using DmTool.Application.Abstractions.Mail;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using HotChocolate.Execution;
using HotChocolate.Types.Relay;

namespace DmTool.Server.GraphQL.Links;

internal sealed class SessionLinks(IRequestExecutorProvider executors) : ISessionLinks
{
    public async ValueTask<string> ToSessionAsync(
        CampaignId campaign, SessionId session, CancellationToken cancellationToken) =>
        $"{await ToSessionsAsync(campaign, cancellationToken)}/{Escape(await IdsAsync(cancellationToken), "Session", session)}";

    public async ValueTask<string> ToSessionsAsync(CampaignId campaign, CancellationToken cancellationToken) =>
        $"/campaigns/{Escape(await IdsAsync(cancellationToken), "Campaign", campaign)}/sessions";

    // The serializer knows the types only once the schema is built, which a background job may ask for first
    private async ValueTask<INodeIdSerializer> IdsAsync(CancellationToken cancellationToken) =>
        (await executors.GetExecutorAsync(cancellationToken: cancellationToken))
        .Schema.Services.GetRequiredService<INodeIdSerializer>();

    private static string Escape(INodeIdSerializer ids, string type, object id) =>
        Uri.EscapeDataString(ids.Format(type, id));
}
