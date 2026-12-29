namespace DmTool.Application.Characters.Play;

// A value of play.values that the app lets a player change
internal sealed record PlayValueKind(string Key, string Label, int? Min, int? Max, bool IsRemovedAtZero = true);
