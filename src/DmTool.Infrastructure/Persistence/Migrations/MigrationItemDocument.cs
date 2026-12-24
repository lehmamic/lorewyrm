using DmTool.Domain.Migrations;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record MigrationItemDocument(
    string Id,
    MigrationRunId RunId,
    MigrationSubjectDocument Subject,
    MigrationOutcome Outcome,
    string? Name,
    string? Message,
    CharacterBackupDocument? Character,
    StatblockBackupDocument? Statblock,
    string? Fingerprint,
    Instant? ExpiresAt,
    ReferenceBackupDocument? References = null)
{
    public const string CollectionName = "migrationItems";

    public static string IdOf(MigrationRunId runId, MigrationSubject subject) =>
        $"{runId.Value:N}:{subject.Kind}:{subject.Id:N}";

    public static MigrationItemDocument From(MigrationItem item) =>
        new(
            IdOf(item.RunId, item.Subject),
            item.RunId,
            MigrationSubjectDocument.From(item.Subject),
            item.Outcome,
            item.Name,
            item.Message,
            item.Character is { } character ? CharacterBackupDocument.From(character) : null,
            item.Statblock is { } statblock ? StatblockBackupDocument.From(statblock) : null,
            item.Fingerprint,
            item.ExpiresAt,
            item.References is { } references ? ReferenceBackupDocument.From(references) : null);

    public MigrationItem ToItem() =>
        new(
            RunId,
            Subject.ToSubject(),
            Outcome,
            Name,
            Message,
            Character?.ToBackup(),
            Statblock?.ToBackup(),
            Fingerprint,
            ExpiresAt,
            References?.ToBackup());
}
