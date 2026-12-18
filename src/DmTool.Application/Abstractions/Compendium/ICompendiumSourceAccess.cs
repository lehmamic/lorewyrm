using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.Compendium;

public interface ICompendiumSourceAccess
{
    Task<SourceAccess> GetAsync(CampaignId? campaignId, bool includeOwnBooks, CancellationToken cancellationToken);

    Task<SourceAccess> GetForAsync(Campaign campaign, bool includeOwnBooks, CancellationToken cancellationToken);
}
