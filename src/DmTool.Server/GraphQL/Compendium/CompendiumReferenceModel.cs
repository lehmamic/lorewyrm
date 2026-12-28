using DmTool.Application.Compendium;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Migrations;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Worlds;
using HotChocolate.Types.Relay;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumReference")]
public sealed record CompendiumReferenceModel(
    CompendiumReferencePlace Place,
    MigrationSubjectKind Kind,
    [property: GraphQLIgnore] Guid Id,
    string? Name,
    [property: ID("Campaign")] CampaignId? CampaignId,
    string? CampaignName,
    [property: ID("World")] WorldId? WorldId,
    string? WorldName,
    ArticleCategory? Category,
    [property: ID("Session")] [property: GraphQLDescription("The session of a session log.")] SessionId? SessionId,
    [property: GraphQLDescription("Whether the object or its campaign or world is deleted. It can still be restored.")] bool IsDeleted,
    [property: GraphQLDescription("Whether the viewer may open the object.")] bool CanOpen,
    [property: GraphQLDescription("Which of the entries asked for the object uses.")]
    IReadOnlyList<ReferencedEntryModel> Entries)
{
    [GraphQLType<NonNullType<IdType>>]
    [GraphQLDescription("The global id of the object.")]
    public string GetTargetId([Service] INodeIdSerializer ids) => Kind switch
    {
        MigrationSubjectKind.Character => ids.Format("Character", CharacterId.From(Id)),
        MigrationSubjectKind.Statblock => ids.Format("Statblock", StatblockId.From(Id)),
        MigrationSubjectKind.Article => ids.Format("Article", ArticleId.From(Id)),
        MigrationSubjectKind.Encounter => ids.Format("Encounter", EncounterId.From(Id)),
        MigrationSubjectKind.Session => ids.Format("Session", Domain.Sessions.SessionId.From(Id)),
        MigrationSubjectKind.SessionLog => ids.Format("SessionLog", SessionLogId.From(Id)),
        MigrationSubjectKind.World => ids.Format("World", Domain.Worlds.WorldId.From(Id)),
        MigrationSubjectKind.Campaign => ids.Format("Campaign", Domain.Campaigns.CampaignId.From(Id)),
        _ => throw new InvalidOperationException($"A {Kind} has no global id."),
    };

    public static CompendiumReferenceModel From(CompendiumReferenceResponse reference) =>
        new(
            reference.Place,
            reference.Kind,
            reference.Id,
            reference.Name,
            reference.CampaignId,
            reference.CampaignName,
            reference.WorldId,
            reference.WorldName,
            reference.Category,
            reference.SessionId,
            reference.IsDeleted,
            reference.CanOpen,
            [.. reference.Entries.Select(entry => new ReferencedEntryModel(entry.Id, entry.Name))]);
}
