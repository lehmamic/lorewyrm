using NodaTime;

namespace DmTool.Domain.Articles;

public sealed record PlayedMark(Instant? PlayedAt)
{
    public static PlayedMark None { get; } = new(PlayedAt: null);

    public bool IsPlayed => PlayedAt is not null;
}
