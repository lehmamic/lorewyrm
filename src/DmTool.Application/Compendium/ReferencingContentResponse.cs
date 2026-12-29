namespace DmTool.Application.Compendium;

public sealed record ReferencingContentResponse(ReferencingContentKind Kind, string TargetId, string Name);
