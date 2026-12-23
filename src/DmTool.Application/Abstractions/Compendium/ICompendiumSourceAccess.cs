using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Compendium;

public interface ICompendiumSourceAccess
{
    Task<SourceAccess> GetAsync(CampaignId? campaignId, SourceScope scope, CancellationToken cancellationToken);

    Task<SourceAccess> GetForOwnerAsync(UserId? owner, Campaign? campaign, CancellationToken cancellationToken);

    Task<SourceAccess> GetForAsync(Campaign campaign, SourceScope scope, CancellationToken cancellationToken);
}
