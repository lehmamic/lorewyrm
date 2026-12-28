using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using NodaTime;

namespace DmTool.Application.Characters;

public sealed class NpcReturn(ICharacterRepository characters, IArticleRepository articles)
{
    internal async Task SaveAsync(Character character, Action change, Instant now, CancellationToken cancellationToken)
    {
        var article = character.CompanionArticleId is { } id ? await articles.FindByIdAsync(id, cancellationToken) : null;
        if (character.IsCompanion && article is not { IsDeleted: false, IsNpc: true })
        {
            throw new InvalidInputException("The article of this NPC is gone. Restore it first.");
        }

        change();

        if (character.NpcArticleId is not null && article!.Npc?.Statblock?.Value.CharacterId != character.Id)
        {
            article.ChangeNpc(
                (article.Npc ?? NpcDetails.Empty).WithStatblock(NpcStatblock.OfCharacter(character.Id)), now);
            await articles.UpdateAsync(article, cancellationToken);
        }

        // Last, so that a failure before it can be tried again.
        await characters.UpdateAsync(character, cancellationToken);
    }
}
