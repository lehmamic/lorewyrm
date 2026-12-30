using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Domain.Articles;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.StartNpcCharacter;

public sealed class StartNpcCharacterCommandHandler(
    IArticleRepository articles,
    ArticleScopes scopes,
    ICharacterRepository characters,
    CharacterRules rules,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    ReaderLanguage readers,
    IClock clock)
    : ICommandHandler<StartNpcCharacterCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(StartNpcCharacterCommand command, CancellationToken cancellationToken)
    {
        var article = await articles.LoadLiveAsync(command.ArticleId, cancellationToken);
        var grant = await scopes.AuthorizeAsync(article.Scope, ArticleAccessLevel.Edit, policy, cancellationToken);
        article.EnsureIsNpc();
        await characters.EnsureNoCompanionAsync(article, cancellationToken);

        var campaign = grant.Campaign!;
        var plugin = (await rules.ResolveAsync(campaign, cancellationToken)).RequirePlugin();
        var workflow = PluginWorkflow.FindCreate(plugin.Pack);
        var now = clock.GetCurrentInstant();

        var character = Character.StartForNpc(
            article.Id,
            campaign.Id,
            campaign.RuleSystemId,
            article.TextFor(await readers.GetAsync(cancellationToken)).Name,
            workflow.Id,
            workflow.EntryStepId,
            CharacterState.ForCreation(campaign.RuleSystemId, campaign.StartLevel, plugin),
            plugin.Manifest.Version,
            now);
        article.ChangeNpc(
            (article.Npc ?? NpcDetails.Empty).WithStatblock(NpcStatblock.OfCharacter(character.Id)), now);

        // An unused character is harmless, a reference to a missing one is not
        await characters.AddAsync(character, cancellationToken);
        await articles.UpdateAsync(article, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}
