using DmTool.Server.GraphQL.Articles;

namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<FighterModel>]
internal static partial class FighterNpcExtensions
{
    [GraphQLDescription("The NPC the fighter is. Without a character sheet, its vitals are those of the fighter. Null for every other fighter, a deleted NPC and without access to it.")]
    public static async Task<ArticleModel?> GetNpcAsync(
        [Parent] FighterModel fighter, IFighterNpcDataLoader npcs, CancellationToken cancellationToken) =>
        fighter.NpcId is { } id ? await npcs.LoadAsync(id, cancellationToken) : null;
}
