namespace DmTool.Application.Characters.Play;

public sealed record PlayChangeResponse(string Key, string Label, string? Before, string? After);
