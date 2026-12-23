using DmTool.Domain.Characters;
using DmTool.Domain.Statblocks;

namespace DmTool.Domain.Migrations;

public sealed record MigrationSubject(MigrationSubjectKind Kind, Guid Id)
{
    public static MigrationSubject Of(CharacterId id) => new(MigrationSubjectKind.Character, id.Value);

    public static MigrationSubject Of(StatblockId id) => new(MigrationSubjectKind.Statblock, id.Value);
}
