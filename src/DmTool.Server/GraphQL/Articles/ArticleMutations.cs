using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.AssignArticleLanguage;
using DmTool.Application.Articles.Commands.ChangeNpcLoot;
using DmTool.Application.Articles.Commands.ChangeNpcVitals;
using DmTool.Application.Articles.Commands.CreateArticle;
using DmTool.Application.Articles.Commands.DeleteArticle;
using DmTool.Application.Articles.Commands.ReorderArticles;
using DmTool.Application.Articles.Commands.RestoreArticle;
using DmTool.Application.Articles.Commands.SetArticleNpc;
using DmTool.Application.Articles.Commands.SetArticlePlayed;
using DmTool.Application.Articles.Commands.SetArticleStatus;
using DmTool.Application.Articles.Commands.SetNpcStatblock;
using DmTool.Application.Articles.Commands.SetSceneTransitions;
using DmTool.Application.Articles.Commands.UpdateArticle;
using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Articles;

[MutationType]
internal static partial class ArticleMutations
{
    [Error<ValidationError>]
    public static async Task<ArticleModel> CreateArticleAsync(
        [ID("World")] WorldId? worldId,
        [ID("Campaign")] CampaignId? campaignId,
        string name,
        ArticleCategory category,
        [ID("Article")] ArticleId? parentId,
        string? summary,
        string? sourceKey,
        string? content,
        IReadOnlyList<ArticleReferenceData>? references,
        IReadOnlyList<SceneTransitionData>? transitions,
        [GraphQLDescription("The NPC details of a person of a campaign.")]
        NpcDetailsData? npc,
        IReadOnlyList<string>? aliases,
        [GraphQLDescription("What a person is or does, as free text.")]
        string? role,
        [GraphQLDescription("The language of the texts above, de or en. Without a value the language of the user.")]
        string? language,
        [GraphQLDescription("The texts of the other languages.")]
        IReadOnlyList<ArticleTextData>? otherTexts,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(
                new CreateArticleCommand(worldId, campaignId, name, category, parentId, summary, sourceKey, content,
                    ArticleDetailsData.OfNew(references, transitions, npc, aliases, role), language, otherTexts),
                cancellationToken));

    [Error<ValidationError>]
    public static async Task<ArticleModel> UpdateArticleAsync(
        [ID("Article")] ArticleId id,
        string name,
        ArticleCategory category,
        [GraphQLDescription("Without a value the status stays as it is. A save never publishes: PUBLISHED changes nothing, use setArticleStatus.")]
        ArticleStatusModel? status,
        string? summary,
        string? content,
        [ID("Article")] ArticleId? parentId,
        IReadOnlyList<ArticleReferenceData> references,
        IReadOnlyList<SceneTransitionData>? transitions,
        [GraphQLDescription("Replaces the NPC details of a person of a campaign. Without a value they stay as they are.")]
        NpcDetailsData? npc,
        [GraphQLDescription("Replaces the other names of the article. Without a value they stay as they are.")]
        IReadOnlyList<string>? aliases,
        [GraphQLDescription("What a person is or does, as free text. Without a value it stays as it is, an empty text removes it.")]
        string? role,
        [GraphQLDescription("The language of the texts above, de or en, added when the article has none in it. Without a value the language that is shown to the user.")]
        string? language,
        [GraphQLDescription("Replaces the texts of all other languages, an empty list removes them. Without a value they stay as they are. In each, aliases, role and npc stay without a value.")]
        IReadOnlyList<ArticleTextData>? otherTexts,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(
                new UpdateArticleCommand(
                    id, name, category, status?.ToArticleStatus(), summary, content, parentId, references, transitions, npc, aliases, role,
                    language, otherTexts, KeepsShownLanguage: true),
                cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Says that the text in one language is in fact written in another one. The article must not have a text in that one yet.")]
    public static async Task<ArticleModel> AssignArticleLanguageAsync(
        [ID("Article")] ArticleId id,
        string from,
        string to,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new AssignArticleLanguageCommand(id, from, to), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Changes only the status of an article. PUBLISHED shows it to the players of the campaign or the readers of the world, every other status hides it.")]
    public static async Task<ArticleModel> SetArticleStatusAsync(
        [ID("Article")] ArticleId id,
        ArticleStatusModel status,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(new SetArticleStatusCommand(id, status.ToArticleStatus()), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Marks a plot or a scene of a campaign as played, or as not played again. Publishes nothing. Marking a session as played marks the scenes of its path by itself.")]
    public static async Task<ArticleModel> SetArticlePlayedAsync(
        [ID("Article")] ArticleId id,
        bool isPlayed,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetArticlePlayedCommand(id, isPlayed), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Publishes an article, or sets a published one back to READY, which hides it from players.")]
    [GraphQLDeprecated("Use setArticleStatus.")]
    public static async Task<ArticleModel> SetArticleReleaseAsync(
        [ID("Article")] ArticleId id,
        bool isReleased,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(SetArticleStatusCommand.ForRelease(id, isReleased), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Gives an NPC a stat block, or takes it away without a value. Everything else stays as it is.")]
    public static async Task<ArticleModel> SetNpcStatblockAsync(
        [ID("Article")] ArticleId id,
        NpcStatblockData? statblock,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetNpcStatblockCommand(id, statblock), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Adds and removes loot of an NPC, so that changes made meanwhile stay. "
        + "Takes out the last item equal to each one in `remove` (entry or text and count), then appends `add`.")]
    public static async Task<ArticleModel> ChangeNpcLootAsync(
        [ID("Article")] ArticleId id,
        IReadOnlyList<LootItemData>? add,
        IReadOnlyList<LootItemData>? remove,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new ChangeNpcLootCommand(id, add ?? [], remove ?? []), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Replaces hit points and conditions of an NPC. A running fight shows the same values. Everything else stays as it is.")]
    public static async Task<ArticleModel> ChangeNpcVitalsAsync(
        [ID("Article")] ArticleId id,
        [GraphQLDescription("Null while the stat block says it. Lapses when the NPC gets another stat block.")]
        int? maximumHitPoints,
        int damage,
        int temporaryHitPoints,
        IReadOnlyList<FighterConditionData> conditions,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(
                new ChangeNpcVitalsCommand(id, maximumHitPoints, damage, temporaryHitPoints, conditions), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Assigns an NPC to a plot or a scene, or removes it there. Everything else stays as it is.")]
    public static async Task<ArticleModel> SetArticleNpcAsync(
        [ID("Article")] ArticleId id,
        [ID("Article")] ArticleId npcId,
        bool isAssigned,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetArticleNpcCommand(id, npcId, isAssigned), cancellationToken));

    [Error<ValidationError>]
    public static async Task<ArticleModel> SetSceneTransitionsAsync(
        [ID("Article")] ArticleId id,
        IReadOnlyList<SceneTransitionData> transitions,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetSceneTransitionsCommand(id, transitions), cancellationToken));

    [Error<ValidationError>]
    [UseMutationConvention(PayloadFieldName = "articles")]
    public static async Task<IReadOnlyList<ArticleSummaryModel>> ReorderArticlesAsync(
        [ID("World")] WorldId? worldId,
        [ID("Campaign")] CampaignId? campaignId,
        [ID("Article")] ArticleId? parentId,
        [ID("Article")] IReadOnlyList<ArticleId> orderedIds,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(
                new ReorderArticlesCommand(worldId, campaignId, parentId, orderedIds), cancellationToken))
            .Select(ArticleSummaryModel.From),
        ];

    [Error<ValidationError>]
    [ID("Article")]
    public static async Task<ArticleId> DeleteArticleAsync(
        [ID("Article")] ArticleId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteArticleCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<ArticleModel> RestoreArticleAsync(
        [ID("Article")] ArticleId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new RestoreArticleCommand(id), cancellationToken));
}
