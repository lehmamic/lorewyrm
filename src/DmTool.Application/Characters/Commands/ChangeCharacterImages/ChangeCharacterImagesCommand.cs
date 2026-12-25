using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterImages;

public sealed record ChangeCharacterImagesCommand(CharacterId CharacterId, CharacterImagesData Images)
    : ICommand<CharacterResponse>;
