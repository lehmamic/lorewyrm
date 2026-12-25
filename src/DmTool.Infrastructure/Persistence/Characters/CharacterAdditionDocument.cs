using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterAdditionDocument(
    string EntryId, string? Role, string? Note, bool IsFromGameMaster, Instant AddedAt)
{
    public static IReadOnlyList<CharacterAdditionDocument>? FromList(IReadOnlyList<CharacterAddition>? additions) =>
        additions is { Count: > 0 }
            ?
            [
                .. additions.Select(addition => new CharacterAdditionDocument(
                    addition.EntryId.Value, addition.Role, addition.Note, addition.IsFromGameMaster, addition.AddedAt)),
            ]
            : null;

    public CharacterAddition ToAddition() =>
        new(CompendiumEntryId.From(EntryId), Role, Note, IsFromGameMaster, AddedAt);
}
