using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using Mediator;
using NodaTime;

namespace DmTool.Application.Books.Commands.OrderCampaignBooks;

public sealed class OrderCampaignBooksCommandHandler(
    ICampaignRepository campaigns,
    ICompendiumSourceAccess sourceAccess,
    IAuthorizationPolicy policy,
    CampaignResponses responses,
    IClock clock)
    : ICommandHandler<OrderCampaignBooksCommand, CampaignResponse>
{
    public async ValueTask<CampaignResponse> Handle(OrderCampaignBooksCommand command, CancellationToken cancellationToken)
    {
        var campaign = await campaigns.LoadLiveAsync(command.CampaignId, cancellationToken);
        policy.EnsureCan(campaign.Members, CampaignPermission.EditContent);

        var books = command.BookIds.Select(BookCatalog.Parse).ToArray();
        var access = await sourceAccess.GetForAsync(campaign, SourceScope.Campaign, cancellationToken);
        if (books.Any(book => !access.OpenBooks.Contains(book)))
        {
            throw new InvalidInputException("Only books that are unlocked in the campaign can be ordered.");
        }

        campaign.OrderBooks(books, clock.GetCurrentInstant());
        await campaigns.UpdateAsync(campaign, cancellationToken);

        return await responses.CreateAsync(campaign, cancellationToken);
    }
}
