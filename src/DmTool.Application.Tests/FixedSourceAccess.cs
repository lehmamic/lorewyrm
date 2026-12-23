using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;

namespace DmTool.Application.Tests;

internal sealed class FixedSourceAccess : ICompendiumSourceAccess
{
    public CampaignId CampaignWithBooks { get; } = CampaignId.New();

    public HashSet<string> UnlockedBooks { get; } = new(StringComparer.Ordinal);

    public bool OwnsBooks { get; set; }

    public List<SourceScope> CampaignScopes { get; } = [];

    public bool ReadsEverything { get; set; }

    private SourceAccess Open =>
        new(UnlockedBooks.Select(source => BookId.Of(RuleSystemCatalog.DnD2024, source)).ToHashSet());

    public Task<SourceAccess> GetAsync(CampaignId? campaignId, SourceScope scope, CancellationToken cancellationToken) =>
        Task.FromResult(campaignId == CampaignWithBooks || (scope is SourceScope.Character or SourceScope.OthersCharacter && OwnsBooks)
            || (scope is SourceScope.Reader or SourceScope.Character && ReadsEverything) ? Open : SourceAccess.OnlyOpen);

    public Task<SourceAccess> GetForOwnerAsync(UserId? ownerId, Campaign? campaign, CancellationToken cancellationToken) =>
        Task.FromResult(Open);

    public Task<SourceAccess> GetForAsync(Campaign campaign, SourceScope scope, CancellationToken cancellationToken)
    {
        CampaignScopes.Add(scope);
        return Task.FromResult(Open);
    }
}
