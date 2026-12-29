using DmTool.Application.Characters.Secrets;
using DmTool.Domain.Characters;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterSecret")]
public sealed record CharacterSecretModel(
    [property: ID("CharacterSecret")] CharacterSecretId Id,
    string Title,
    string? Text,
    [property: GraphQLDescription("Whether the game masters of the current campaign may read it.")]
    bool IsReleased,
    bool ViewerIsAuthor,
    bool ViewerCanRelease)
{
    public static CharacterSecretModel From(CharacterSecretResponse secret) =>
        new(
            CharacterSecretId.From(secret.Id),
            secret.Content.Title ?? "",
            secret.Content.Text,
            secret.IsReleased,
            secret.ViewerIsAuthor,
            secret.ViewerCanRelease);

    public override string ToString() => nameof(CharacterSecretModel);
}
