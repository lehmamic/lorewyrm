namespace DmTool.Application.Articles;

public sealed record ArticleDetailsData(
    IReadOnlyList<ArticleReferenceData> References,
    IReadOnlyList<SceneTransitionData>? Transitions = null,
    NpcDetailsData? Npc = null,
    IReadOnlyList<string>? Aliases = null,
    string? Role = null)
{
    public static ArticleDetailsData? OfNew(
        IReadOnlyList<ArticleReferenceData>? references,
        IReadOnlyList<SceneTransitionData>? transitions,
        NpcDetailsData? npc,
        IReadOnlyList<string>? aliases,
        string? role) =>
        (references, transitions, npc, aliases, role) is (null, null, null, null, null)
            ? null
            : new(references ?? [], transitions, npc, aliases, role);
}
