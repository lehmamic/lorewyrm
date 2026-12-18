using DmTool.Application.Campaigns;
using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Books.Commands.LockCampaignBook;

public sealed record LockCampaignBookCommand(CampaignId CampaignId, string BookId) : ICommand<CampaignResponse>;
