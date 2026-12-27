namespace DmTool.Application.Articles;

public sealed record AssignedNpcResponse(Guid NpcId, string Name, string? Role, string? Summary, Guid SourceId, string SourceName);
