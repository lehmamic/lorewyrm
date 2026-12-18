using DmTool.Application.Campaigns;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Commands.UnlockCampaignBook;

public sealed record UnlockCampaignBookCommand(CampaignId CampaignId, string BookId) : ICommand<CampaignResponse>;
