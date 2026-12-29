namespace DmTool.Infrastructure.Persistence.Articles;

// What the language migration sets on a document. The driver translates initializers, not constructors.
internal sealed class ArticleLanguageFields
{
    public IReadOnlyList<ArticleTextDocument>? Texts { get; init; }

    public long? Version { get; init; }
}
