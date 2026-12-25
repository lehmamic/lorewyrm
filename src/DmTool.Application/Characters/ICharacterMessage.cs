using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

public interface ICharacterMessage
{
    CharacterId CharacterId { get; }
}
