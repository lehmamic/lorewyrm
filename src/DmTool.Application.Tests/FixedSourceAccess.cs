using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Tests;

internal sealed class FixedSourceAccess : ICompendiumSourceAccess
{
    public CampaignId CampaignWithBooks { get; } = CampaignId.New();

    public HashSet<string> UnlockedBooks { get; } = new(StringComparer.Ordinal);

    public bool OwnsBooks { get; set; }

    private SourceAccess Open =>
        new(UnlockedBooks.Select(source => BookId.Of(RuleSystemCatalog.DnD2024, source)).ToHashSet());

    public Task<SourceAccess> GetAsync(CampaignId? campaignId, bool includeOwnBooks, CancellationToken cancellationToken) =>
        Task.FromResult(campaignId == CampaignWithBooks || (includeOwnBooks && OwnsBooks) ? Open : SourceAccess.OnlyOpen);

    public Task<SourceAccess> GetForAsync(Campaign campaign, bool includeOwnBooks, CancellationToken cancellationToken) => Task.FromResult(Open);
}
