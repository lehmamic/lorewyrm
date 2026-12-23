using DmTool.Domain.Migrations;

namespace DmTool.Application.Migrations;

public sealed record MigrationItemResponse(
    MigrationSubjectKind Kind, Guid SubjectId, MigrationOutcome Outcome, string? Name, string? Message);
