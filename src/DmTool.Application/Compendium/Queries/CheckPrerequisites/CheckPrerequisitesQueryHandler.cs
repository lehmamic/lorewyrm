using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain.RuleSystems;
using Mediator;

namespace DmTool.Application.Compendium.Queries.CheckPrerequisites;

[AllowWithoutResourceAuthorization("Checks a character the caller sends; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class CheckPrerequisitesQueryHandler(
    CompendiumEntryLookup lookup, EntryReplacementCatalog replacements, ICompendiumSourceAccess sourceAccess)
    : IQueryHandler<CheckPrerequisitesQuery, IReadOnlyList<PrerequisiteCheckResponse>>
{
    public async ValueTask<IReadOnlyList<PrerequisiteCheckResponse>> Handle(
        CheckPrerequisitesQuery query, CancellationToken cancellationToken)
    {
        var errors = RulePluginSchemas.Errors(RulePluginSchemas.CharacterDraft, query.Character);
        if (errors.Count > 0)
        {
            throw new InvalidInputException($"The character is invalid: {string.Join("; ", errors)}.");
        }

        var ids = CompendiumEntryIds.Parse(query.EntryIds, CheckPrerequisitesQuery.MaxIds);
        var found = await lookup.FindAsync(ids, cancellationToken);
        var access = await sourceAccess.GetAsync(query.CampaignId, SourceScope.Character, cancellationToken);
        var system = RuleSystemId.From(query.Character.GetProperty("systemId").GetString()!);
        var renamed = await replacements.LoadAsync(system, plugin: null, cancellationToken);
        var facts = CharacterFactsReader.Read(renamed.InJson(query.Character));

        return
        [
            .. ids.Select(id =>
            {
                if (found.GetValueOrDefault(id)?.Read(access) is not { Restricted: false } entry)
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
