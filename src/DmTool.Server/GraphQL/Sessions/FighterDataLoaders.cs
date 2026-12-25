using DmTool.Application.Characters.Queries.ListCharacterAvatars;
using DmTool.Domain.Characters;
using GreenDonut;
using Mediator;

namespace DmTool.Server.GraphQL.Sessions;

internal static class FighterDataLoaders
{
    [DataLoader(ServiceScope = DataLoaderServiceScope.OriginalScope)]
    public static async Task<IReadOnlyDictionary<CharacterId, string>> GetCharacterAvatarAsync(
        IReadOnlyList<CharacterId> ids, IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new ListCharacterAvatarsQuery([.. ids]), cancellationToken))
        .ToDictionary(avatar => CharacterId.From(avatar.CharacterId), avatar => avatar.AvatarImageId.ToString());
}
