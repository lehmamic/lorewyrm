using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.ListCharacterAvatars;

public sealed record ListCharacterAvatarsQuery(IReadOnlyCollection<CharacterId> CharacterIds)
    : IQuery<IReadOnlyList<CharacterAvatarResponse>>;
