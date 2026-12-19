using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Books.Queries.HasImportedBooks;

public sealed class HasImportedBooksQueryHandler(
    ICampaignRepository campaigns, BookCatalog catalog, IAuthorizationPolicy policy)
    : IQueryHandler<HasImportedBooksQuery, bool>
{
    public async ValueTask<bool> Handle(HasImportedBooksQuery query, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(query.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.View);

        return (await catalog.ListAsync(cancellationToken)).Any(book => book.Id.SystemId == campaign.RuleSystemId);
    }
}
