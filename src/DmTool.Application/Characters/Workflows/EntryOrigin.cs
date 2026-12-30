namespace DmTool.Application.Characters.Workflows;

internal sealed record EntryOrigin(string From, string Root, string? Role, int Pick = 1);
