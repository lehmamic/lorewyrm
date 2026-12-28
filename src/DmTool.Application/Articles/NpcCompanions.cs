using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;

namespace DmTool.Application.Articles;

internal static class NpcCompanions
{
    public static async Task<Character?> FindCompanionAsync(
        this ICharacterRepository characters, Article article, CancellationToken cancellationToken) =>
        article.Scope.CampaignId is { } campaignId && article.IsNpc
            ? (await characters.ListByCampaignAsync(campaignId, cancellationToken))
                .FirstOrDefault(character => character.CompanionArticleId == article.Id)
            : null;

    public static async Task EnsureNoCompanionAsync(
        this ICharacterRepository characters, Article article, CancellationToken cancellationToken)
    {
        if (await characters.FindCompanionAsync(article, cancellationToken) is not null)
        {
            throw new InvalidInputException(
                "This NPC accompanies the group with its character. Make the character an NPC again first.");
        }
    }
}
