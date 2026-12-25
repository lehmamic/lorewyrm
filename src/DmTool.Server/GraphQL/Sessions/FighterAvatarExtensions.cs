namespace DmTool.Server.GraphQL.Sessions;

[ExtendObjectType<FighterModel>]
internal static partial class FighterAvatarExtensions
{
    [GraphQLDescription("The avatar of the character. Null without a character or without access to it.")]
    public static async Task<string?> GetAvatarImageIdAsync(
        [Parent] FighterModel fighter, ICharacterAvatarDataLoader avatars, CancellationToken cancellationToken) =>
        fighter.CharacterId is { } id ? await avatars.LoadAsync(id, cancellationToken) : null;
}
