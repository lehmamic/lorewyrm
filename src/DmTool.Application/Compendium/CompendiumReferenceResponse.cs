using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Migrations;
using DmTool.Domain.Sessions;
using DmTool.Domain.Worlds;

namespace DmTool.Application.Compendium;

public sealed record CompendiumReferenceResponse(
    CompendiumReferencePlace Place,
    MigrationSubjectKind Kind,
    Guid Id,
    string? Name,
    CampaignId? CampaignId,
    string? CampaignName,
    WorldId? WorldId,
    string? WorldName,
    ArticleCategory? Category,
    SessionId? SessionId,
    bool IsDeleted,
    bool CanOpen,
    IReadOnlyList<ReferencedEntryResponse> Entries);
