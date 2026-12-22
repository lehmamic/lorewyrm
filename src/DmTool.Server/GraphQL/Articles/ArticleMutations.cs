using DmTool.Application.Articles;
using DmTool.Application.Articles.Commands.CreateArticle;
using DmTool.Application.Articles.Commands.DeleteArticle;
using DmTool.Application.Articles.Commands.ReorderArticles;
using DmTool.Application.Articles.Commands.RestoreArticle;
using DmTool.Application.Articles.Commands.SetArticleRelease;
using DmTool.Application.Articles.Commands.SetNpcStatblock;
using DmTool.Application.Articles.Commands.SetSceneTransitions;
using DmTool.Application.Articles.Commands.UpdateArticle;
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
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(
                new CreateArticleCommand(worldId, campaignId, name, category, parentId, summary, sourceKey),
                cancellationToken));

    [Error<ValidationError>]
    public static async Task<ArticleModel> UpdateArticleAsync(
        [ID("Article")] ArticleId id,
        string name,
        ArticleCategory category,
        ArticleStatus status,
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
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(
            await mediator.Send(
                new UpdateArticleCommand(
                    id, name, category, status, summary, content, parentId, references, transitions, npc, aliases, role),
                cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Shows a person of a campaign to its players, or hides it again.")]
    public static async Task<ArticleModel> SetArticleReleaseAsync(
        [ID("Article")] ArticleId id,
        bool isReleased,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetArticleReleaseCommand(id, isReleased), cancellationToken));

    [Error<ValidationError>]
    [GraphQLDescription("Gives an NPC a stat block, or takes it away without a value. Everything else stays as it is.")]
    public static async Task<ArticleModel> SetNpcStatblockAsync(
        [ID("Article")] ArticleId id,
        NpcStatblockData? statblock,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        ArticleModel.From(await mediator.Send(new SetNpcStatblockCommand(id, statblock), cancellationToken));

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
