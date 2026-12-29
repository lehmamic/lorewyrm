namespace DmTool.Domain.Characters;

public sealed record CharacterSecretContent(string? Title, string? Text)
{
    // No log and no message prints what a player keeps secret
    public override string ToString() => nameof(CharacterSecretContent);
}
