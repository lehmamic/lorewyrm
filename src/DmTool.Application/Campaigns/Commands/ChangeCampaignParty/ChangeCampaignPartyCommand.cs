using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Campaigns.Commands.ChangeCampaignParty;

public sealed record ChangeCampaignPartyCommand(CampaignId CampaignId, PartyData Party) : ICommand<CampaignResponse>;
