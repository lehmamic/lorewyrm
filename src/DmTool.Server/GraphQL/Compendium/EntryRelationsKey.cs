using DmTool.Application.Abstractions.Compendium;
using DmTool.Domain.Campaigns;

namespace DmTool.Server.GraphQL.Compendium;

public sealed record EntryRelationsKey(
    string EntryId, string Locale, CampaignId? CampaignId, SourceScope Scope, string? PreferredSource);
