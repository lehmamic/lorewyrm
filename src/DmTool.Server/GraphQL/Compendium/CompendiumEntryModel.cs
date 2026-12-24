using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Compendium;
using DmTool.Domain.Campaigns;
using DmTool.Server.Images;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumEntry")]
public sealed record CompendiumEntryModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    string SystemId,
    string Type,
    string Slug,
    string PackId,
    string Name,
    string? Description,
    string Language,
    bool Restricted,
    bool Removed,
    string? TextSource,
    IReadOnlyList<CompendiumEntrySourceModel> Sources,
    IReadOnlyList<string> Tags,
    Guid? ImageId,
    [property: GraphQLDescription("The campaign to pass to /images/{id} with the image id.")] Guid? ImageCampaignId,
    string? ImageUrl,
    string? ImageAlt,
    string? ImageCredit,
    string? Data,
    string? Choices,
    string? Grants,
    string? Rolls,
    string? Progression,
    string? Prerequisites,
    string? Params,
    string? Capacity,
    int SchemaVersion,
    IReadOnlyList<EntryFacetModel> Facets,
    EntryRarityModel? Rarity,
    [property: GraphQLDescription("The former ids of this entry that still lead to it.")] IReadOnlyList<string> ReplacedIds,
    [property: GraphQLIgnore] CampaignId? CampaignId,
    [property: GraphQLIgnore] SourceScope Scope,
    [property: GraphQLIgnore] string? PreferredSource)
{
    public static CompendiumEntryModel From(
        CompendiumEntryResponse entry,
        CampaignId? campaignId,
        SourceScope scope = SourceScope.Reader,
        string? preferredSource = null) =>
        new(
            entry.Id,
            entry.SystemId,
            entry.Type,
            entry.Slug,
            entry.PackId,
            entry.Name,
            entry.Description,
            entry.Language,
            entry.Restricted,
            entry.Removed,
            entry.TextSource,
            [.. entry.Sources.Select(CompendiumEntrySourceModel.From)],
            entry.Tags,
            entry.ImageId,
            entry.ImageId is null ? null : campaignId?.Value,
            entry.ImageId is { } image ? ImageEndpoints.UrlOf(image, campaignId) : null,
            entry.ImageAlt,
            entry.ImageCredit,
            entry.Data,
            entry.Choices,
            entry.Grants,
            entry.Rolls,
            entry.Progression,
            entry.Prerequisites,
            entry.Params,
            entry.Capacity,
            entry.SchemaVersion,
            [.. entry.Facets.Select(EntryFacetModel.From)],
            entry.Rarity is { } rarity ? EntryRarityModel.From(rarity) : null,
            entry.ReplacedIds,
            campaignId,
            scope,
            preferredSource);
}
