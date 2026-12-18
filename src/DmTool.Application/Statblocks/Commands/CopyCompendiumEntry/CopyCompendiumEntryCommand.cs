using DmTool.Domain.Campaigns;
using Mediator;

namespace DmTool.Application.Statblocks.Commands.CopyCompendiumEntry;

public sealed record CopyCompendiumEntryCommand(
    CampaignId CampaignId, string EntryId, string? Name = null, string Locale = "en") : ICommand<StatblockResponse>;
