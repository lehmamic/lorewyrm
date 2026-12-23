using DmTool.Application.Compendium;
using NodaTime;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ContentPack")]
public sealed record ContentPackModel(
    [property: ID("ContentPack")] string Id,
    [property: GraphQLDescription("The id in the manifest of the pack.")] string PackId,
    string RuleSystemName,
    string Version,
    IReadOnlyList<string> SourceNames,
    int EntryCount,
    [property: GraphQLDescription("A pack that came with a plugin cannot be retired.")] bool IsFromPlugin,
    [property: GraphQLDescription("Null while the pack is active.")] Instant? RetiredAt)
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
            pack.RetiredAt);
}
