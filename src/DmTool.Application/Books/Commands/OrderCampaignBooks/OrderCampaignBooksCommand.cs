using DmTool.Application.Campaigns;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Commands.OrderCampaignBooks;

public sealed record OrderCampaignBooksCommand(CampaignId CampaignId, IReadOnlyList<string> BookIds) : ICommand<CampaignResponse>;
