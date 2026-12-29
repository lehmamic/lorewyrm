using DmTool.Domain.Characters;

namespace DmTool.Application.Characters.Secrets;

public sealed record CharacterSecretResponse(
    Guid Id, CharacterSecretContent Content, bool IsReleased, bool ViewerIsAuthor, bool ViewerCanRelease);
