using System.Collections.Immutable;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Domain.Sessions;

public sealed record DateProposal(
    DateProposalId Id,
    LocalDateTime Date,
    UserId? ProposedBy,
    ImmutableDictionary<UserId, DateVote> Votes,
    Instant? RemovedAt)
{
    public bool IsLive => RemovedAt is null;

    internal static DateProposal ByGameMaster(LocalDateTime date) =>
        new(DateProposalId.New(), date, null, ImmutableDictionary<UserId, DateVote>.Empty, null);

    internal static DateProposal ByPlayer(LocalDateTime date, UserId player) =>
        ByGameMaster(date) with
        {
            ProposedBy = player,
            Votes = ImmutableDictionary<UserId, DateVote>.Empty.Add(player, DateVote.Yes),
        };

    internal DateProposal WithVote(UserId player, DateVote? vote) =>
        this with { Votes = vote is { } value ? Votes.SetItem(player, value) : Votes.Remove(player) };
}
