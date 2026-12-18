using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class FixedSourceAccess : ICompendiumSourceAccess
{
    public CampaignId CampaignWithBooks { get; } = CampaignId.New();

    public HashSet<string> UnlockedBooks { get; } = new(StringComparer.Ordinal);

    private SourceAccess Open =>
        new(UnlockedBooks.Select(source => BookId.Of(RuleSystemCatalog.DnD2024, source)).ToHashSet());

    public Task<SourceAccess> GetAsync(CampaignId? campaignId, CancellationToken cancellationToken) =>
        Task.FromResult(campaignId == CampaignWithBooks ? Open : SourceAccess.OnlyOpen);

    public Task<SourceAccess> GetForAsync(Campaign campaign, CancellationToken cancellationToken) => Task.FromResult(Open);
}
