using Vogen;

namespace DmTool.Domain.Sessions;

[ValueObject<Guid>]
public readonly partial struct DateProposalId
{
    public static DateProposalId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A date proposal id must not be empty.") : Validation.Ok;
}
