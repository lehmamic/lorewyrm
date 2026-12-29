using DmTool.Application.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ContentPackSource")]
public sealed record ContentPackSourceModel(
    [property: GraphQLType<NonNullType<IdType>>] string BookId,
    string Name);

[GraphQLName("ContentPack")]
public sealed record ContentPackModel(
    [property: ID("ContentPack")] string Id,
    [property: GraphQLDescription("The id in the manifest of the pack.")] string PackId,
    string RuleSystemName,
    string Version,
    IReadOnlyList<string> SourceNames,
    int EntryCount,
    [property: GraphQLDescription("A pack that came with a plugin cannot be retired.")] bool IsFromPlugin,
    [property: GraphQLDescription("Null while the pack is active.")] Instant? RetiredAt,
    [property: GraphQLDescription("The entries of the pack per type, in the order the latest plugin of the system gives.")]
    IReadOnlyList<CompendiumTypeModel> Types,
    [property: GraphQLDescription(
        "When entries of the retired pack were deleted. It cannot be restored then, only uploaded again.")]
    Instant? CleanedUpAt,
    [property: GraphQLDescription("The id of the rule system of the pack.")] string SystemId,
    IReadOnlyList<string> Languages,
    [property: GraphQLDescription("When the installed content of the pack was imported.")] Instant ImportedAt,
    IReadOnlyList<ContentPackSourceModel> Sources)
{
    public static ContentPackModel From(ContentPackResponse pack) =>
        new(
            pack.Id,
            pack.Id,
            pack.RuleSystemName,
            pack.Version,
            pack.SourceNames,
            pack.EntryCount,
            pack.IsFromPlugin,
            pack.RetiredAt,
            [.. pack.Types.Select(CompendiumTypeModel.From)],
            pack.CleanedUpAt,
            pack.SystemId,
            pack.Languages,
            pack.ImportedAt,
            [.. pack.Sources.Select(source => new ContentPackSourceModel(source.BookId, source.Name))]);
}
