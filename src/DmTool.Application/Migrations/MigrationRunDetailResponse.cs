namespace DmTool.Application.Migrations;

public sealed record MigrationRunDetailResponse(MigrationRunResponse Run, IReadOnlyList<MigrationItemResponse> Items);
