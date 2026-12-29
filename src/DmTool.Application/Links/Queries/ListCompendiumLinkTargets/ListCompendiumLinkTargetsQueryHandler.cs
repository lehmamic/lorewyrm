using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Domain.Compendium;
using Mediator;

namespace DmTool.Application.Links.Queries.ListCompendiumLinkTargets;

[AllowWithoutResourceAuthorization("The compendium is no user data; ICompendiumSourceAccess checks the campaign and decides which books are open.")]
public sealed class ListCompendiumLinkTargetsQueryHandler(
    ICompendiumRepository compendium,
    ICompendiumSourceAccess sourceAccess,
    EntryReplacementCatalog replacements)
    : IQueryHandler<ListCompendiumLinkTargetsQuery, IReadOnlyList<CompendiumLinkTargetResponse>>
{
    public async ValueTask<IReadOnlyList<CompendiumLinkTargetResponse>> Handle(
        ListCompendiumLinkTargetsQuery query, CancellationToken cancellationToken)
    {
        var systemId = CompendiumSystemIds.Parse(query.SystemId);
        var access = await sourceAccess.GetAsync(query.CampaignId, query.Scope, cancellationToken);

        var renamed = await replacements.LoadAsync(systemId, plugin: null, cancellationToken);

        return
        [
            .. (await compendium.ListNamesAsync(systemId, access, cancellationToken))
                .Select(entry => new CompendiumLinkTargetResponse(
                    entry.Id.Value,
                    entry.Id.Type,
                    entry.Name.Resolve(query.Locale, entry.OriginalLanguage).Text,
                    renamed.ReplacedBy(entry.Id),
                    entry.Forms.WordFormsIn(query.Locale),
                    entry.Forms.ListFormsIn(query.Locale),
                    TextsOf(entry)))
                .OrderBy(target => target.EntryId, StringComparer.Ordinal),
        ];
    }

    private static IReadOnlyList<CompendiumLinkTextResponse> TextsOf(CompendiumEntryName entry) =>
    [
        .. entry.Name.Texts.Keys
            .Union(entry.Forms.WordForms.Keys)
            .Union(entry.Forms.ListForms.Keys)
            .Order(StringComparer.Ordinal)
            .Select(language => new CompendiumLinkTextResponse(
                language,
                entry.Name.Texts.GetValueOrDefault(language),
                entry.Forms.WordForms.GetValueOrDefault(language) ?? [],
                entry.Forms.ListForms.GetValueOrDefault(language) ?? [])),
    ];
}
