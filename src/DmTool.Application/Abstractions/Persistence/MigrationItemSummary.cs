using DmTool.Domain.Migrations;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record MigrationItemSummary(MigrationSubject Subject, MigrationOutcome Outcome, string? Name, string? Message);
