using Vogen;

namespace DmTool.Domain.Encounters;

[ValueObject<Guid>]
public readonly partial struct CombatantId
{
    public static CombatantId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A combatant id must not be empty.") : Validation.Ok;
}
