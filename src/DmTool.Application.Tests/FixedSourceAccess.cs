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

    public RuleSystemId System { get; set; } = RuleSystemCatalog.DnD2024;

    public bool OwnsBooks { get; set; }

    public List<SourceScope> CampaignScopes { get; } = [];

    public bool ReadsEverything { get; set; }

    public IReadOnlyList<string> Order { get; set; } = [];

    public IReadOnlyList<string> OwnBooks { get; set; } = [];

    private SourceAccess Open => Order.Count > 0
        ? new([.. Order.Select(IReadOnlySet<BookId> (source) => new HashSet<BookId> { BookId.Of(System, source) })])
        : new(UnlockedBooks.Select(source => BookId.Of(System, source)).ToHashSet());

    public Task<SourceAccess> GetAsync(CampaignId? campaignId, SourceScope scope, CancellationToken cancellationToken) =>
        Task.FromResult(campaignId == CampaignWithBooks || OpensBooksOfCaller(scope, isInCampaign: campaignId is not null)
            ? Open
            : SourceAccess.OnlyOpen);

    private bool OpensBooksOfCaller(SourceScope scope, bool isInCampaign) => scope switch
    {
        SourceScope.Character => OwnsBooks || ReadsEverything,
        SourceScope.OthersCharacter => !isInCampaign && OwnsBooks,
        SourceScope.Reader => !isInCampaign && ReadsEverything,
        _ => false,
    };

    public Task<SourceAccess> GetForOwnerAsync(UserId? ownerId, Campaign? campaign, CancellationToken cancellationToken) =>
        Task.FromResult(Open);

    public Task<SourceAccess> GetForAsync(Campaign campaign, SourceScope scope, CancellationToken cancellationToken)
    {
        CampaignScopes.Add(scope);
        return Task.FromResult(scope is not SourceScope.Character || OwnBooks.Count == 0
            ? Open
            : new SourceAccess(
                [.. Open.Tiers, OwnBooks.Select(source => BookId.Of(System, source)).ToHashSet()]));
    }
}
