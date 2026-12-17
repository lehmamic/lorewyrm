using DmTool.Application.Compendium;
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
    int SchemaVersion)
{
    public static CompendiumEntryModel From(CompendiumEntryResponse entry) =>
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
            entry.ImageId is { } image ? $"{ImageEndpoints.Prefix}/{image}" : null,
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
            entry.SchemaVersion);
}
