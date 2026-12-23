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

    public IReadOnlyList<string> Order { get; set; } = [];

    public IReadOnlyList<string> OwnBooks { get; set; } = [];

    private SourceAccess Open => Order.Count > 0
        ? new([.. Order.Select(IReadOnlySet<BookId> (source) => new HashSet<BookId> { BookId.Of(RuleSystemCatalog.DnD2024, source) })])
        : new(UnlockedBooks.Select(source => BookId.Of(RuleSystemCatalog.DnD2024, source)).ToHashSet());

    public Task<SourceAccess> GetAsync(CampaignId? campaignId, SourceScope scope, CancellationToken cancellationToken) =>
        Task.FromResult(campaignId == CampaignWithBooks || (scope is SourceScope.Character or SourceScope.OthersCharacter && OwnsBooks)
            || (scope is SourceScope.Reader or SourceScope.Character && ReadsEverything) ? Open : SourceAccess.OnlyOpen);

    public Task<SourceAccess> GetForOwnerAsync(UserId? ownerId, Campaign? campaign, CancellationToken cancellationToken) =>
        Task.FromResult(Open);

    public Task<SourceAccess> GetForAsync(Campaign campaign, SourceScope scope, CancellationToken cancellationToken)
    {
        CampaignScopes.Add(scope);
        return Task.FromResult(scope is SourceScope.Campaign || OwnBooks.Count == 0
            ? Open
            : new SourceAccess(
                [.. Open.Tiers, OwnBooks.Select(source => BookId.Of(RuleSystemCatalog.DnD2024, source)).ToHashSet()]));
    }
}
