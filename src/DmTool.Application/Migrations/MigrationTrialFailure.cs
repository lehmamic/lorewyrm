using DmTool.Domain.Migrations;

namespace DmTool.Application.Migrations;

public sealed record MigrationTrialFailure(MigrationSubjectKind Kind, Guid Id, string StateVersion, string Message);
