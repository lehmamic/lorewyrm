using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

// Older clients save hit points and conditions of an NPC with the fight. They belong to its article.
public sealed class NpcFightVitals(IArticleRepository articles)
{
    public const int MaxRetries = 3;

    internal async Task WriteAsync(
        CampaignId campaignId,
        IReadOnlyList<Fighter> before,
        IReadOnlyList<FighterState> saved,
        CancellationToken cancellationToken)
    {
        var fighters = before.ToDictionary(fighter => fighter.Id);
        foreach (var state in saved.Where(state => state.Damage is not null))
        {
            if (fighters.GetValueOrDefault(state.FighterId) is { LiveNpcId: { } npcId } fighter)
            {
                await WriteAsync(campaignId, npcId, fighter, state, cancellationToken);
            }
        }
    }

    private async Task WriteAsync(
        CampaignId campaignId,
        ArticleId npcId,
        Fighter fighter,
        FighterState saved,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            if (await articles.FindByIdAsync(npcId, cancellationToken) is not { } npc || !npc.IsNpcOf(campaignId))
            {
                return;
            }

            var current = npc.Vitals?.Value;
            var shown = current is null ? fighter : fighter.Showing(current);
            var vitals = current ?? new NpcVitals(null, shown.Damage, shown.TemporaryHitPoints, shown.Conditions);
            if (vitals.After(shown, saved) is not { } changed)
            {
                return;
            }

            npc.ChangeVitals(changed);
            try
            {
                await articles.UpdateAsync(npc, cancellationToken);
                return;
            }
            catch (ConcurrentChangeException) when (attempt < MaxRetries)
            {
            }
        }
    }
}
