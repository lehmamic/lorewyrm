using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Tests;

internal sealed class InMemoryEntryReplacementRepository : IEntryReplacementRepository
{
    private readonly Dictionary<CompendiumEntryId, CompendiumEntryId> _choices = [];
    private readonly HashSet<ReplacementClaim> _claims = [];

    public IReadOnlyList<EntryReplacement> Choices =>
        [.. _choices.Select(choice => new EntryReplacement(choice.Key, choice.Value))];

    public IReadOnlyList<ReplacementClaim> All =>
        [.. _claims, .. _choices.Select(choice => new ReplacementClaim(choice.Value, choice.Key, IsActive: false, IsChosen: true))];

    public Task ChooseAsync(EntryReplacement choice, CancellationToken cancellationToken)
    {
        _choices[choice.From] = choice.To;
        return Task.CompletedTask;
    }

    public Task ForgetChoicesAsync(IReadOnlyCollection<EntryReplacement> choices, CancellationToken cancellationToken)
    {
        foreach (var choice in choices.Where(choice => _choices.GetValueOrDefault(choice.From) == choice.To))
        {
            _choices.Remove(choice.From);
        }

        return Task.CompletedTask;
    }

    public Task KeepClaimsAsync(IReadOnlyCollection<ReplacementClaim> claims, CancellationToken cancellationToken)
    {
        _claims.UnionWith(claims.Select(claim => claim with { IsActive = false }));
        return Task.CompletedTask;
    }
}
