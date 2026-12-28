using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public sealed class NpcFightVitals(IArticleRepository articles)
{
    public const int MaxRetries = 3;

    // Older clients save hit points and conditions of an NPC with the fight. They belong to its article.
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

    internal async Task<IReadOnlyDictionary<ArticleId, NpcVitals>> LoadAsync(
        CampaignId campaignId, SessionFight? fight, CancellationToken cancellationToken) =>
        fight?.LiveNpcIds is { Count: > 0 } ids
            ? (await articles.ListByIdsAsync(ids, cancellationToken))
                .Where(npc => npc.IsNpcOf(campaignId) && npc.Vitals is not null)
                .ToDictionary(npc => npc.Id, npc => npc.Vitals!.Value.Value)
            : new Dictionary<ArticleId, NpcVitals>();

    // A fight that ended before articles had vitals holds the only values of its NPCs.
    internal async Task TakeOverAsync(CampaignId campaignId, SessionFight reopened, CancellationToken cancellationToken)
    {
        foreach (var fighter in reopened.Known)
        {
            if (fighter.LiveNpcId is { } npcId && fighter.ToVitals() is { } own)
            {
                await ChangeAsync(campaignId, npcId, current => current is null ? own : null, cancellationToken);
            }
        }
    }

    private Task WriteAsync(
        CampaignId campaignId,
        ArticleId npcId,
        Fighter fighter,
        FighterState saved,
        CancellationToken cancellationToken) =>
        ChangeAsync(
            campaignId,
            npcId,
            current =>
            {
                var shown = current is null ? fighter : fighter.Showing(current);
                var vitals = current ?? new NpcVitals(
                    fighter.OverriddenMaximumHitPoints, shown.Damage, shown.TemporaryHitPoints, shown.Conditions);

                return vitals.After(shown, saved);
            },
            cancellationToken);

    private async Task ChangeAsync(
        CampaignId campaignId, ArticleId npcId, Func<NpcVitals?, NpcVitals?> change, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            if (await articles.FindByIdAsync(npcId, cancellationToken) is not { } npc || !npc.IsNpcOf(campaignId))
            {
                return;
            }

            if (change(npc.Vitals?.Value) is not { } changed)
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
