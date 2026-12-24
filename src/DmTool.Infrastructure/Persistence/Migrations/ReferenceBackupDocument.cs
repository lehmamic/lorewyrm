using DmTool.Domain.Migrations;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record ReferenceBackupDocument(IReadOnlyList<ReferenceValueDocument> Values)
{
    public static ReferenceBackupDocument From(ReferenceBackup backup) =>
        new([.. backup.Values.Select(value => new ReferenceValueDocument(value.Path, value.Value, value.Fingerprint))]);

    public ReferenceBackup ToBackup() =>
        new([.. Values.Select(value => new ReferenceValue(value.Path, value.Value, value.Fingerprint))]);
}
