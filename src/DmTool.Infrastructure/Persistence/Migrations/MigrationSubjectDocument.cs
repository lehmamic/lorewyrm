using DmTool.Domain.Migrations;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record MigrationSubjectDocument(MigrationSubjectKind Kind, Guid SubjectId)
{
    public static MigrationSubjectDocument From(MigrationSubject subject) => new(subject.Kind, subject.Id);

    public MigrationSubject ToSubject() => new(Kind, SubjectId);
}
