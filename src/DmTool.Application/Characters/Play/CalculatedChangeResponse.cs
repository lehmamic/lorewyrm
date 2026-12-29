namespace DmTool.Application.Characters.Play;

public sealed record CalculatedChangeResponse(string Key, string Label, int? Before, int? After);
