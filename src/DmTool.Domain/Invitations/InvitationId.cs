using Vogen;

namespace DmTool.Domain.Invitations;

[ValueObject<Guid>]
public readonly partial struct InvitationId
{
    public static InvitationId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("An invitation id must not be empty.") : Validation.Ok;
}
