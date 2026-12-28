using DmTool.Application.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("CompendiumReferences")]
public sealed record CompendiumReferencesModel(
    string Name,
    string? EntryId,
    string? PackId,
    Instant RemovedAt,
    IReadOnlyList<CompendiumReferenceModel> References)
{
    public static CompendiumReferencesModel From(CompendiumReferencesResponse response) =>
        new(
            response.Name,
            response.EntryId,
            response.PackId,
            response.RemovedAt,
            [.. response.References.Select(CompendiumReferenceModel.From)]);
}
