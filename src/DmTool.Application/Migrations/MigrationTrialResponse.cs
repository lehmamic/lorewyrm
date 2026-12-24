namespace DmTool.Application.Migrations;

public sealed record MigrationTrialResponse(
    CharacterTrialCounts Characters,
    StatblockTrialCounts Statblocks,
    IReadOnlyList<MigrationTrialFailure> Failures);
