using Vogen;

namespace DmTool.Domain.Sessions;

[ValueObject<Guid>]
public readonly partial struct SessionPathStepId
{
    public static SessionPathStepId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A session path step id must not be empty.") : Validation.Ok;
}
