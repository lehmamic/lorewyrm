using Vogen;

namespace DmTool.Domain.Migrations;

[ValueObject<Guid>]
public readonly partial struct MigrationRunId
{
    public static MigrationRunId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A migration run id must not be empty.") : Validation.Ok;
}
