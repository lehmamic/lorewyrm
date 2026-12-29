using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Domain.Articles;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;
using Microsoft.Extensions.Logging;

namespace DmTool.Application.Sessions;

public sealed partial class NpcFightMaximums(
    ISessionRepository sessions,
    SessionEditor editor,
    ContenderLoader contenderLoader,
    IAuthorizationPolicy policy,
    ILogger<NpcFightMaximums> logger)
{
    // The article is saved already, so nothing that goes wrong here may fail its save.
    internal async Task RefreshAsync(Article npc, NpcStatblock? before)
    {
        var statblock = npc.Npc?.Statblock?.Value;
        if (!npc.IsNpc || statblock?.CharacterId is not null || Equals(statblock, before))
        {
            return;
        }

        try
        {
            var running = (await sessions.ListByCampaignsAsync([npc.Scope.CampaignId!.Value], CancellationToken.None))
                .Where(session => session.Run.Value.Fights.Any(fight => !fight.IsEnded && fight.LiveNpcIds.Contains(npc.Id)));
            foreach (var session in running)
            {
                await RefreshAsync(session.Id, npc, keepsUnread: statblock?.IsSameSource(before) ?? false);
            }
        }
        catch (Exception exception)
        {
            LogFailed(logger, exception, npc.Id.Value);
        }
    }

    // Read again with every attempt, so that the last of several changes wins.
    private async Task RefreshAsync(SessionId sessionId, Article npc, bool keepsUnread)
    {
        int? maximum = null;
        // Only the values count here, so any language does.
        var combatant = new Combatant(
            CombatantId.New(), npc.TextFor(ContentLanguage.Fallback).Name, CombatantSource.OfNpc(npc.Id), CombatantSide.Enemy, quantity: 1, []);

        await editor.EditAsync(
            sessionId,
            policy,
            SessionParts.None,
            async (campaign, token) =>
                maximum = (await contenderLoader.LoadAsync(campaign, [], [combatant], "en", token))[0].Values.MaximumHitPoints,
            (session, now) =>
            {
                if (maximum is not null || !keepsUnread)
                {
                    session.ChangeNpcMaximum(npc.Id, maximum, now);
                }
            },
            CancellationToken.None);
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "The running fights of NPC {NpcId} keep its former maximum.")]
    private static partial void LogFailed(ILogger logger, Exception exception, Guid npcId);
}
