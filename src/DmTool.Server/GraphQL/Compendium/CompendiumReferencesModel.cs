using DmTool.Application.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumReferences")]
public sealed record CompendiumReferencesModel(
    string Name,
    string? EntryId,
    string? PackId,
    Instant RemovedAt,
    IReadOnlyList<CompendiumReferenceModel> References,
    [property: GraphQLDescription("The entries, book sections and rule plugins that link to it.")]
    IReadOnlyList<ReferencingContentModel> Content,
    [property: GraphQLDescription("Only what nothing uses can be deleted.")] bool IsUsed,
    [property: GraphQLDescription("The entry that an administrator chose to replace it.")] ReferencedEntryModel? Replacement)
{
    public static CompendiumReferencesModel From(CompendiumReferencesResponse response) =>
        new(
            response.Name,
            response.EntryId,
            response.PackId,
            response.RemovedAt,
            [.. response.References.Select(CompendiumReferenceModel.From)],
            [.. response.Content.Select(ReferencingContentModel.From)],
            response.IsUsed,
            ReferencedEntryModel.From(response.Replacement));
}
