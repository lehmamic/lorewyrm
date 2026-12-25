using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed record CharacterAdditionDocument(
    CharacterAdditionId Id, string EntryId, string? Role, string? Note, bool IsFromGameMaster, Instant AddedAt)
{
    public static CharacterAdditionDocument From(CharacterAddition addition) =>
        new(
            addition.Id,
            addition.EntryId.Value,
            addition.Role,
            addition.Note,
            addition.IsFromGameMaster,
            addition.AddedAt);

    public static IReadOnlyList<CharacterAdditionDocument>? FromList(IReadOnlyList<CharacterAddition>? additions) =>
        additions is { Count: > 0 } ? [.. additions.Select(From)] : null;

    public CharacterAddition ToAddition() =>
        new(Id, CompendiumEntryId.From(EntryId), Role, Note, IsFromGameMaster, AddedAt);
}
