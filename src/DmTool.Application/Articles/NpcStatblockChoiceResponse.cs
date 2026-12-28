namespace DmTool.Application.Articles;

public sealed record NpcStatblockChoiceResponse(string Choice, IReadOnlyList<string> Options);
