namespace DmTool.Application.Sessions;

public sealed record SessionRunResponse(
    IReadOnlyList<SessionPathStepResponse> Path,
    string Notes,
    IReadOnlyList<SessionFightResponse> Fights,
    IReadOnlyList<SessionNpcResponse> Npcs,
    IReadOnlyList<Guid> AbsentCharacterIds);
