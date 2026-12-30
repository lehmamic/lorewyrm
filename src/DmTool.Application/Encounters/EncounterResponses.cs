using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Sessions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Sessions;

namespace DmTool.Application.Encounters;

public sealed class EncounterResponses(
    ICharacterRepository characters, IArticleRepository articles, ISessionRepository sessions,
    OpponentNames opponentNames, ReaderLanguage readers)
{
    public async Task<EncounterResponse> CreateAsync(
        Encounter encounter, Campaign campaign, CancellationToken cancellationToken) =>
        (await CreateAsync([encounter], campaign, cancellationToken))[0];

    public async Task<IReadOnlyList<EncounterResponse>> CreateAsync(
        IReadOnlyList<Encounter> encounters, Campaign campaign, CancellationToken cancellationToken)
    {
        if (encounters.Count == 0)
        {
            return [];
        }

        ArticleId[] sceneIds = [.. encounters.SelectMany(encounter => encounter.SceneIds).Distinct()];
        SessionId[] sessionIds = [.. encounters.Select(encounter => encounter.SessionId).OfType<SessionId>().Distinct()];

        var party = await characters.ListByCampaignAsync(campaign.Id, cancellationToken);
        var scenesById = sceneIds.Length == 0
            ? []
            : (await articles.ListByIdsAsync(sceneIds, cancellationToken))
                .Where(article => article.IsSceneOf(campaign.Id))
                .ToDictionary(article => article.Id);
        var sessionsById = sessionIds.Length == 0
            ? []
            : (await sessions.FindByIdsAsync(sessionIds, cancellationToken))
                .Where(session => !session.IsDeleted && session.CampaignId == campaign.Id)
                .ToDictionary(session => session.Id);

        var names = await opponentNames.LoadAsync(
            encounters.SelectMany(encounter => encounter.Combatants
                .Select(combatant => new StoredOpponent(campaign, combatant.Source.EntryId, combatant.Source.NpcId))
                .Concat(encounter.Hazards.Select(hazard => new StoredOpponent(campaign, hazard.EntryId, null)))),
            cancellationToken);

        var reader = await readers.GetAsync(cancellationToken);

        return [.. encounters.Select(encounter => Create(encounter, party, scenesById, sessionsById, names, reader))];
    }

    private static EncounterResponse Create(
        Encounter encounter,
        IReadOnlyList<Character> characters,
        Dictionary<ArticleId, Article> scenesById,
        Dictionary<SessionId, Session> sessionsById,
        ShownOpponentNames names,
        ContentLanguage reader)
    {
        var participants = encounter.ParticipantsAmong(characters).Select(character => character.Id).ToHashSet();
        EncounterLinkResponse[] scenes =
        [
            .. encounter.SceneIds.Select(scenesById.GetValueOrDefault).OfType<Article>()
                .Select(scene => new EncounterLinkResponse(scene.Id.Value, scene.TextFor(reader).Name)),
        ];

        return encounter.ToResponse(
            [
                .. encounter.CombatantsBeside(characters).Select(combatant => combatant.ToResponse(
                    names.Of(encounter.CampaignId, combatant.Source.EntryId, combatant.Source.NpcId, combatant.Name))),
            ],
            [.. encounter.PartyAmong(characters).ToEncounterResponses(character => participants.Contains(character.Id))],
            scenes.FirstOrDefault(),
            encounter.SessionId is { } sessionId && sessionsById.GetValueOrDefault(sessionId) is { } session
                ? new EncounterLinkResponse(session.Id.Value, session.Title)
                : null,
            scenes,
            [
                .. encounter.Hazards.Select(hazard =>
                    hazard.ToResponse(names.Of(encounter.CampaignId, hazard.EntryId, null, hazard.Name))),
            ]);
    }
}
