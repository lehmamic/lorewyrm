using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.MarkSessionFightLoot;

public sealed class MarkSessionFightLootCommandHandler(
    SessionEditor editor, ICharacterRepository characters, IAuthorizationPolicy policy)
    : ICommandHandler<MarkSessionFightLootCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(MarkSessionFightLootCommand command, CancellationToken cancellationToken)
    {
        IReadOnlyList<LootMark> marks = [];

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            async (campaign, token) =>
            {
                if (command.Marks.Count > SessionFight.MaxLootMarks)
                {
                    throw new InvalidInputException($"Send at most {SessionFight.MaxLootMarks} marks of loot.");
                }

                marks = [.. command.Marks.Select(ToMark)];
                await EnsurePlayingAsync(campaign, marks, token);
            },
            (session, now) => session.MarkLoot(command.EncounterId, marks, now),
            cancellationToken);
    }

    // The item is the key into the loot of the encounter, so a replaced entry id is not resolved.
    private static LootMark ToMark(LootMarkData mark)
    {
        if (mark.EntryId is null == mark.Text is null)
        {
            throw new InvalidInputException("A loot item is either a compendium entry or a text.");
        }

        var item = mark.EntryId is { } entryId
            ? LootItem.OfEntry(CompendiumEntryIds.Parse([entryId], 1)[0])
            : LootItem.OfText(mark.Text!);

        return new LootMark(mark.FighterId, item, mark.Number, mark.Rolls ?? [], mark.IsHandedOut, mark.CharacterId);
    }

    private async Task EnsurePlayingAsync(
        Campaign campaign, IReadOnlyList<LootMark> marks, CancellationToken cancellationToken)
    {
        CharacterId[] ids = [.. marks.Select(mark => mark.CharacterId).OfType<CharacterId>().Distinct()];
        if (ids.Length > 0
            && (await characters.FindByIdsAsync(ids, cancellationToken))
                .Count(character => character.PlaysIn(campaign.Id) && character.NpcArticleId is null) != ids.Length)
        {
            throw new ReferenceNotFoundException("A character does not play in this campaign.");
        }
    }
}
