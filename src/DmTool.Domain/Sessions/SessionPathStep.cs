using DmTool.Domain.Articles;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed record SessionPathStep
{
    public const int NoteMaxLength = 2_000;

    public SessionPathStep(SessionPathStepId id, ArticleId? sceneId, string? note, Instant at)
    {
        if ((sceneId is null) == (note is null))
        {
            throw new DomainException("A step of the path is either a scene or a note.");
        }

        Id = id;
        SceneId = sceneId;
        Note = note is null ? null : Text.Required(note, NoteMaxLength, "note on the path");
        At = at;
    }

    public SessionPathStepId Id { get; }

    public ArticleId? SceneId { get; }

    public string? Note { get; }

    public Instant At { get; }
}
