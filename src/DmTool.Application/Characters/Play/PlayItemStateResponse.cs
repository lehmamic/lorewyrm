namespace DmTool.Application.Characters.Play;

public sealed record PlayItemStateResponse(string Id, string Label, bool IsOn, string? LockReason);
