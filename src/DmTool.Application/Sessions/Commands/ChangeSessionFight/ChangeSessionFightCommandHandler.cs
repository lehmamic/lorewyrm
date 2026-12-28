using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.ChangeSessionFight;

public sealed class ChangeSessionFightCommandHandler(
    SessionEditor editor, EntryReplacementCatalog replacements, RulePluginSelection plugins, IAuthorizationPolicy policy)
    : ICommandHandler<ChangeSessionFightCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(ChangeSessionFightCommand command, CancellationToken cancellationToken)
    {
        FighterState[] sent = [.. command.Fighters.Select(ToState)];
        IReadOnlyList<FighterState> states = sent;

        return await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.Fight(command.EncounterId),
            async (campaign, token) => states = await WithCurrentConditionsAsync(sent, campaign, token),
            (session, now) => session.ChangeFight(
                command.EncounterId, command.Round, command.ActiveFighterId, states, command.RemovedFighterIds ?? [], now),
            cancellationToken);
    }

    private static FighterState ToState(FighterData fighter) =>
        new(
            fighter.FighterId,
            fighter.Initiative,
            fighter.MaximumHitPoints,
            fighter.Damage,
            [
                .. fighter.Conditions.Select(condition =>
                    new FighterCondition(CompendiumEntryIds.Parse([condition.EntryId], 1)[0], condition.Level)),
            ],
            fighter.IsOut,
            fighter.TemporaryHitPoints);

    private async Task<IReadOnlyList<FighterState>> WithCurrentConditionsAsync(
        IReadOnlyList<FighterState> states, Campaign campaign, CancellationToken cancellationToken)
    {
        CompendiumEntryId[] sent = [.. states.SelectMany(state => state.Conditions).Select(condition => condition.EntryId).Distinct()];
        if (sent.Length == 0)
        {
            return states;
        }

        var plugin = await plugins.ResolveMajorAsync(campaign.RuleSystemId, campaign.RuleSystemMajor, cancellationToken);
        var current = new Dictionary<CompendiumEntryId, CompendiumEntryId>();
        foreach (var id in sent)
        {
            current[id] = (await replacements.LoadAsync(id.SystemId, plugin, cancellationToken)).Resolve(id);
        }

        return [.. states.Select(state => state with { Conditions = Merge(state.Conditions, current) })];
    }

    private static IReadOnlyList<FighterCondition> Merge(
        IReadOnlyList<FighterCondition> conditions, Dictionary<CompendiumEntryId, CompendiumEntryId> current)
    {
        var keptAs = new Dictionary<CompendiumEntryId, CompendiumEntryId>();
        foreach (var sent in conditions.Select(condition => condition.EntryId).OrderByDescending(id => current[id] == id))
        {
            keptAs.TryAdd(current[sent], sent);
        }

        return
        [
            .. conditions
                .Where(condition => keptAs[current[condition.EntryId]] == condition.EntryId)
                .Select(condition => condition with { EntryId = current[condition.EntryId] }),
        ];
    }
}
