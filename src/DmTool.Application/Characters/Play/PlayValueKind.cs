namespace DmTool.Application.Characters.Play;

internal sealed record PlayValueKind(string Key, string Label, int? Min, int? Max, bool IsRemovedAtZero = true);
