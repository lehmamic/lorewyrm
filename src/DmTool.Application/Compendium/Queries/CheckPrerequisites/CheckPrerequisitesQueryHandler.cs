using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using Mediator;

namespace DmTool.Application.Compendium.Queries.CheckPrerequisites;

[AllowWithoutResourceAuthorization("Checks a character the caller sends against public compendium entries; nothing is stored.")]
public sealed class CheckPrerequisitesQueryHandler(ICompendiumRepository compendium)
    : IQueryHandler<CheckPrerequisitesQuery, IReadOnlyList<PrerequisiteCheckResponse>>
{
    public async ValueTask<IReadOnlyList<PrerequisiteCheckResponse>> Handle(
        CheckPrerequisitesQuery query, CancellationToken cancellationToken)
    {
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.CharacterDraft, query.Character);
        if (errors.Count > 0)
        {
            throw new DomainException($"The character is invalid: {string.Join("; ", errors)}.");
        }

        var ids = CompendiumEntryIds.Parse(query.EntryIds, CheckPrerequisitesQuery.MaxIds);
        var found = (await compendium.FindByIdsAsync(ids, cancellationToken)).ToDictionary(entry => entry.Id);
        var facts = CharacterFactsReader.Read(query.Character);

        return
        [
            .. ids.Select(id =>
            {
                if (!found.TryGetValue(id, out var entry))
                {
                    return new PrerequisiteCheckResponse(id.Value, false, false, []);
                }

                if (entry.Rules.Prerequisites is not { } json)
                {
                    return new PrerequisiteCheckResponse(id.Value, true, true, []);
                }

                var unmet = PrerequisiteJson.Parse(json).Unmet(facts);
                return new PrerequisiteCheckResponse(
                    id.Value,
                    true,
                    unmet.Count == 0,
                    [.. unmet.Select(condition => new UnmetPrerequisiteResponse(condition.Describe(), PrerequisiteJson.Serialize(condition)))]);
            }),
        ];
    }
}
