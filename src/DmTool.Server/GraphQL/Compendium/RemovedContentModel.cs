using DmTool.Application.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("RemovedContent")]
public sealed record RemovedContentModel(
    [property: GraphQLDescription("Null for a retired pack.")] string? EntryId,
    [property: GraphQLDescription("The pack of a removed layer or the retired pack.")] string? PackId,
    IReadOnlyList<string> PackIds,
    string Name,
    Instant RemovedAt,
    ReferenceCountsModel References,
    [property: GraphQLDescription("Only what nothing uses can be deleted.")] bool IsUsed,
    [property: GraphQLDescription("The entry that an administrator chose to replace it.")] ReferencedEntryModel? Replacement)
{
    public static RemovedContentModel From(RemovedContentResponse content) =>
        new(
            content.EntryId,
            content.PackId,
            content.PackIds,
            content.Name,
            content.RemovedAt,
            ReferenceCountsModel.From(content.References),
            content.IsUsed,
            ReferencedEntryModel.From(content.Replacement));
}
