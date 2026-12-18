using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.GetStatblock;

public sealed class GetStatblockQueryHandler(
    IStatblockRepository statblocks, StatblockAccess access, IAuthorizationPolicy policy)
    : IQueryHandler<GetStatblockQuery, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(GetStatblockQuery query, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadLiveAsync(query.StatblockId, cancellationToken);
        await access.AuthorizeAsync(statblock.CampaignId, CampaignPermission.ViewSecrets, policy, cancellationToken);

        return statblock.ToResponse();
    }
}
