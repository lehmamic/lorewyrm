using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Domain.Authorization;
using Mediator;

namespace DmTool.Application.Statblocks.Queries.GetStatblockTemplate;

public sealed class GetStatblockTemplateQueryHandler(
    IStatblockRepository statblocks,
    StatblockMigrator migrator,
    StatblockAccess access,
    StatblockRules rules,
    StatblockResolver resolver,
    IAuthorizationPolicy policy)
    : IQueryHandler<GetStatblockTemplateQuery, StatblockTemplateResponse>
{
    public async ValueTask<StatblockTemplateResponse> Handle(
        GetStatblockTemplateQuery query, CancellationToken cancellationToken)
    {
        var campaign = await access.AuthorizeAsync(
            query.CampaignId, CampaignPermission.EditContent, policy, cancellationToken);
        var ruleSet = await rules.RequireAsync(campaign, cancellationToken);

        switch (query)
        {
            case { EntryId: not null, StatblockId: not null }:
                throw new InvalidInputException("A stat block starts either from a compendium entry or from another stat block.");

            case { EntryId: { } entryId }:
                var entry = await resolver.LoadEntryAsync(campaign, ruleSet, entryId, cancellationToken);
                var (name, data) = await resolver.ReadEntryAsync(campaign, ruleSet, entry, query.Locale, cancellationToken);
                return new StatblockTemplateResponse(name, data);

            case { StatblockId: { } id }:
                var found = (await statblocks.FindLiveInAsync(campaign, [id], cancellationToken)).SingleOrDefault()
                    ?? throw new ReferenceNotFoundException("The stat block does not exist in this campaign.");
                var statblock = await migrator.LoadMigratedAsync(found, campaign, cancellationToken);
                return new StatblockTemplateResponse(statblock.Name, statblock.Data);

            default:
                return new StatblockTemplateResponse(null, ruleSet.DefaultData());
        }
    }
}
