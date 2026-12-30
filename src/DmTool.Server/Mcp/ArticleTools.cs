using System.ComponentModel;
using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.AssignArticleLanguage;
using DmTool.Application.Articles.Commands.CreateArticle;
using DmTool.Application.Articles.Commands.DeleteArticle;
using DmTool.Application.Articles.Commands.ReorderArticles;
using DmTool.Application.Articles.Commands.RestoreArticle;
using DmTool.Application.Articles.Commands.SetArticleNpc;
using DmTool.Application.Articles.Commands.SetArticlePlayed;
using DmTool.Application.Articles.Commands.SetArticleStatus;
using DmTool.Application.Articles.Commands.SetSceneTransitions;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Articles.Queries.GetArticle;
using DmTool.Application.Articles.Queries.ListAssignedNpcs;
using DmTool.Application.Articles.Queries.ListCampaignArticles;
using DmTool.Application.Articles.Queries.ListSceneTransitions;
using DmTool.Application.Articles.Queries.ListWorldArticles;
using DmTool.Application.Exceptions;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Articles;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class ArticleTools(IMediator mediator)
{
    private const string ScopeHint = "Pass exactly one of worldId (the world wiki) or campaignId (the campaign's own articles).";

    [McpServerTool(Name = "list_articles", ReadOnly = true)]
    [Description("Lists the articles of a world wiki or of a campaign, without their content. Players of a campaign and readers of a world get only the published ones. For plots and scenes, game masters also get isPlayed and playedAt. Names and short descriptions are in the user's language, searchTexts holds those of the other languages, languages says in which ones an article has its texts. " + ScopeHint)]
    public async Task<IReadOnlyList<ArticleSummaryResponse>> ListArticles(
        [Description("The id of the world (a UUID).")] Guid? worldId = null,
        [Description("The id of the campaign (a UUID).")] Guid? campaignId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => (worldId, campaignId) switch
        {
            ({ } world, null) => mediator.Send(new ListWorldArticlesQuery(WorldId.From(world)), cancellationToken),
            (null, { } campaign) => mediator.Send(new ListCampaignArticlesQuery(CampaignId.From(campaign)), cancellationToken),
            _ => throw new InvalidInputException(ScopeHint),
        });

    [McpServerTool(Name = "get_article", ReadOnly = true)]
    [Description("Returns one article with its Markdown content, references and, for a scene, the transitions to the next scenes. For a plot or a scene, game masters also get isPlayed and playedAt, for an NPC the choices of its stat block and its vitals (hit points and conditions). Players and readers can read published articles only. An article can have its texts in several languages: languages lists them and language says which one is shown.")]
    public async Task<ArticleResponse> GetArticle(
        [Description("The id of the article (a UUID).")] Guid articleId,
        [Description("The language to read, de or en; an article without it shows English, else what it has. Without a value the user's language.")] string? language = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new GetArticleQuery(ArticleId.From(articleId), language), cancellationToken));

    [McpServerTool(Name = "create_article")]
    [Description("Creates an article in a world wiki or a campaign as a draft that players and readers do not see. Content and the details of an NPC follow with update_article. " + ScopeHint)]
    public async Task<ArticleResponse> CreateArticle(
        [Description("The name of the article.")] string name,
        [Description("The category, e.g. Person, Settlement or Plot. Scene exists only in campaigns.")] ArticleCategory category,
        [Description("The id of the world (a UUID).")] Guid? worldId = null,
        [Description("The id of the campaign (a UUID).")] Guid? campaignId = null,
        [Description("The id of the article it belongs to.")] Guid? parentId = null,
        [Description("A one-line short description.")] string? summary = null,
        [Description("The language of name and summary, de or en. Without a value the user's language counts.")] string? language = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CreateArticleCommand(
                worldId is { } world ? WorldId.From(world) : null,
                campaignId is { } campaign ? CampaignId.From(campaign) : null,
                name,
                category,
                parentId is { } parent ? ArticleId.From(parent) : null,
                summary,
                Language: language),
            cancellationToken));

    [McpServerTool(Name = "update_article")]
    [Description("Replaces name, category, short description, content, parent and references of an article, and optionally the status, the role of a person, the NPC details and aliases. Read the article with get_article right before and pass what should stay: a short description, content, parent or reference you leave out is removed. A published article stays published, its readers see the change at once. Name, short description, content, aliases, role and the NPC texts belong to one language; category, parent, references, transitions, stat block and loot to the article. Pass the language you read with get_article when you change that text, and another one to add a translation; without language the user's language counts. The answer shows the user's language.")]
    public async Task<ArticleResponse> UpdateArticle(
        [Description("The id of the article (a UUID).")] Guid articleId,
        [Description("The name of the article.")] string name,
        [Description("The category.")] ArticleCategory category,
        [Description("Draft, Stub, Ready (fully prepared, stays hidden from players) or Outdated; leave it out to keep the status. A save never publishes, use set_article_status for that. Canon is accepted for older clients and means Draft.")] ArticleStatusModel? status = null,
        [Description("A one-line short description.")] string? summary = null,
        [Description("The content in Markdown.")] string? content = null,
        [Description("The id of the article it belongs to, or null for the top level.")] Guid? parentId = null,
        [Description("References as field name and target article id, e.g. faction (an organisation, military, formation or religion) and location (a settlement, building, geography or country) of a Person.")] IReadOnlyList<ArticleReferenceData>? references = null,
        [Description("The next scenes of a Scene; leave it out to keep them unchanged.")] IReadOnlyList<SceneTransitionData>? transitions = null,
        [Description("The details of an NPC (a Person of a campaign): Markdown texts, stat block and loot. Replaces all of them; leave it out to keep them. The stat block of a compendium entry may carry choices, what is picked for it: leave choices out to keep the picks of the same entry, send an empty list to take them back; picks the entry does not offer are refused with what it offers. Another stat block drops the picks and the maximum hit points set on the NPC. A loot item is an entryId or a text; count says how many of an entry the NPC has, left out keeps the saved value, otherwise 1.")] NpcDetailsData? npc = null,
        [Description("Other names of the article; mentions of them are linked. Replaces all of them; leave it out to keep them.")] IReadOnlyList<string>? aliases = null,
        [Description("What a Person is or does, as free text of at most 200 characters, e.g. harbour master. Leave it out to keep it; an empty text removes it.")] string? role = null,
        [Description("The language of the texts, de or en: the language that get_article returned, or another one to add a translation. Without a value the user's language counts.")] string? language = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new UpdateArticleCommand(
                ArticleId.From(articleId),
                name,
                category,
                status?.ToArticleStatus(),
                summary,
                content,
                parentId is { } parent ? ArticleId.From(parent) : null,
                references ?? [],
                transitions,
                npc,
                aliases,
                role,
                language),
            cancellationToken));

    [McpServerTool(Name = "assign_article_language")]
    [Description("Says that the text of an article in one language is in fact written in another one, e.g. an older text that counts as German is English. Changes no text. The article must not have a text in the other language yet.")]
    public async Task<ArticleResponse> AssignArticleLanguage(
        [Description("The id of the article (a UUID).")] Guid articleId,
        [Description("The language the text has now, de or en.")] string from,
        [Description("The language it is written in, de or en.")] string to,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new AssignArticleLanguageCommand(ArticleId.From(articleId), from, to), cancellationToken));

    [McpServerTool(Name = "set_article_status")]
    [Description("Changes only the status of an article. Published shows the whole text to the players of the campaign or the readers of the world, for an NPC without its motivation, relationships, rumours, secret, stat block and loot. Every other status hides it, Ready marks it as fully prepared and still hidden.")]
    public async Task<ArticleResponse> SetArticleStatus(
        [Description("The id of the article (a UUID).")] Guid articleId,
        [Description("Draft, Stub, Ready (fully prepared, stays hidden), Published or Outdated.")] ArticleStatus status,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetArticleStatusCommand(ArticleId.From(articleId), status), cancellationToken));

    [McpServerTool(Name = "set_article_played")]
    [Description("Marks a plot or a scene of a campaign as played, or as not played again. Marking a session as played marks the scenes of its path by itself. Publishes nothing. Game masters only.")]
    public async Task<ArticleResponse> SetArticlePlayed(
        [Description("The id of the plot or scene (a UUID).")] Guid articleId,
        [Description("True if it has been played.")] bool isPlayed = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetArticlePlayedCommand(ArticleId.From(articleId), isPlayed), cancellationToken));

    [McpServerTool(Name = "release_article")]
    [Description("Deprecated, use set_article_status. Publishes an article, or sets a published one back to Ready, which hides it.")]
    public async Task<ArticleResponse> ReleaseArticle(
        [Description("The id of the article (a UUID).")] Guid articleId,
        [Description("True to show it to the players, false to hide it.")] bool isReleased = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            SetArticleStatusCommand.ForRelease(ArticleId.From(articleId), isReleased), cancellationToken));

    [McpServerTool(Name = "set_scene_transitions")]
    [Description("Replaces all transitions of a scene: which scenes can follow and on which condition. Read the scene first and pass the transitions that should stay. Changes nothing else.")]
    public async Task<ArticleResponse> SetSceneTransitions(
        [Description("The id of the scene (a UUID).")] Guid articleId,
        [Description("The next scenes as target article id and an optional condition, e.g. \"if the guard is bribed\".")] IReadOnlyList<SceneTransitionData> transitions,
        CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetSceneTransitionsCommand(ArticleId.From(articleId), transitions), cancellationToken));

    [McpServerTool(Name = "list_scene_transitions", ReadOnly = true)]
    [Description("Lists all transitions between the scenes of a campaign, the scene graph.")]
    public async Task<IReadOnlyList<SceneLinkResponse>> ListSceneTransitions(
        [Description("The id of the campaign (a UUID).")] Guid campaignId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListSceneTransitionsQuery(CampaignId.From(campaignId)), cancellationToken));

    [McpServerTool(Name = "reorder_articles")]
    [Description("Sets the order of all articles that belong to one parent (or of the top level). " + ScopeHint)]
    public async Task<IReadOnlyList<ArticleSummaryResponse>> ReorderArticles(
        [Description("All sibling article ids in the new order.")] IReadOnlyList<Guid> orderedIds,
        [Description("The id of the world (a UUID).")] Guid? worldId = null,
        [Description("The id of the campaign (a UUID).")] Guid? campaignId = null,
        [Description("The id of the parent article, or null for the top level.")] Guid? parentId = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ReorderArticlesCommand(
                worldId is { } world ? WorldId.From(world) : null,
                campaignId is { } campaign ? CampaignId.From(campaign) : null,
                parentId is { } parent ? ArticleId.From(parent) : null,
                [.. orderedIds.Select(ArticleId.From)]),
            cancellationToken));

    [McpServerTool(Name = "list_assigned_npcs", ReadOnly = true)]
    [Description("Lists the NPCs of a plot or a scene, with those of the plots above it, for a plot also those of the plots and scenes below it, and where each comes from (game master; empty for players). An NPC from below does not belong to the other scenes of the plot.")]
    public async Task<IReadOnlyList<AssignedNpcResponse>> ListAssignedNpcs(
        [Description("The id of the plot or scene (a UUID).")] Guid articleId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new ListAssignedNpcsQuery(ArticleId.From(articleId)), cancellationToken));

    [McpServerTool(Name = "set_article_npc")]
    [Description("Assigns an NPC (a Person of the campaign) to a plot or a scene, or removes it there. Changes nothing else.")]
    public async Task<ArticleResponse> SetArticleNpc(
        [Description("The id of the plot or scene (a UUID).")] Guid articleId,
        [Description("The id of the NPC (a UUID).")] Guid npcId,
        [Description("True to assign, false to remove.")] bool isAssigned = true,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new SetArticleNpcCommand(ArticleId.From(articleId), ArticleId.From(npcId), isAssigned), cancellationToken));

    [McpServerTool(Name = "delete_article", Destructive = true)]
    [Description("Deletes an article; it can be restored with restore_article for 30 days.")]
    public async Task<Guid> DeleteArticle(
        [Description("The id of the article (a UUID).")] Guid articleId, CancellationToken cancellationToken) =>
        (await McpErrors.TranslateAsync(() => mediator.Send(new DeleteArticleCommand(ArticleId.From(articleId)), cancellationToken))).Value;

    [McpServerTool(Name = "restore_article")]
    [Description("Restores a deleted article.")]
    public async Task<ArticleResponse> RestoreArticle(
        [Description("The id of the article (a UUID).")] Guid articleId, CancellationToken cancellationToken) =>
        await McpErrors.TranslateAsync(() => mediator.Send(new RestoreArticleCommand(ArticleId.From(articleId)), cancellationToken));
}
