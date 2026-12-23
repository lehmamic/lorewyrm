using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Migrations;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.GetStatblock;

public sealed class GetStatblockQueryHandler(
    IStatblockRepository statblocks, StatblockAccess access, StatblockMigrator migrator, IAuthorizationPolicy policy)
    : IQueryHandler<GetStatblockQuery, StatblockResponse>
{
    public async ValueTask<StatblockResponse> Handle(GetStatblockQuery query, CancellationToken cancellationToken)
    {
        var statblock = await statblocks.LoadLiveAsync(query.StatblockId, cancellationToken);
        var campaign = await access.AuthorizeAsync(
            statblock.CampaignId, CampaignPermission.ViewSecrets, policy, cancellationToken);

        return (await migrator.LoadMigratedAsync(statblock, campaign, cancellationToken)).ToResponse();
    }
}
