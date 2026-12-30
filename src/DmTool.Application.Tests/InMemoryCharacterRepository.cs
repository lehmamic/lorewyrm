using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;

namespace DmTool.Application.Tests;

internal sealed class InMemoryCharacterRepository : ICharacterRepository
{
    private readonly List<Character> _characters = [];

    public IReadOnlyList<Character> All =>
        IsUnreadable ? throw new InvalidOperationException("The database is gone.") : _characters;

    public Queue<Character> CompetingSaves { get; } = [];

    public Queue<Character?> FailingSaves { get; } = [];

    private bool IsUnreadable { get; set; }

    public CharacterId? BrokenDocument { get; set; }

    public Task<Character?> FindByIdAsync(CharacterId id, CancellationToken cancellationToken) =>
        id == BrokenDocument
            ? throw new InvalidOperationException("The document does not map.")
            : Task.FromResult(_characters.FirstOrDefault(character => character.Id == id));

    public Task<IReadOnlyList<Character>> FindByIdsAsync(
        IReadOnlyCollection<CharacterId> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Character>>([.. _characters.Where(character => ids.Contains(character.Id))]);

    public Task<IReadOnlyList<Character>> ListByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Character>>(
            [.. _characters.Where(character => !character.IsDeleted && character.CampaignId == campaignId)]);

    public Task<IReadOnlyList<Character>> ListOutlinesByCampaignAsync(CampaignId campaignId, CancellationToken cancellationToken) =>
        ListByCampaignAsync(campaignId, cancellationToken);

    public Task<IReadOnlyList<Character>> ListByOwnerAsync(UserId ownerId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Character>>(
            [.. _characters.Where(character => !character.IsDeleted && character.OwnerId == ownerId)]);

    public Task<IReadOnlyList<Character>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Character>>(
        [
            .. _characters.Where(character => !character.IsDeleted
                                              && (character.Images.AvatarImageId == imageId
                                                  || character.Images.CoverImageId == imageId)),
        ]);

    public Task<IReadOnlyList<CharacterMigrationCandidate>> ListMigrationCandidatesAsync(
        RuleSystemId systemId, CampaignId? campaignId, PluginVersion target, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CharacterMigrationCandidate>>(
        [
            .. _characters
                .Where(character => !character.IsDeleted
                                    && character.RuleSystemId == systemId
                                    && character.StateVersion != target
                                    && (campaignId is null || character.CampaignId == campaignId))
                .Select(character => new CharacterMigrationCandidate(
                    character.Id, character.StateVersion, character.RefusedMigrations)),
        ]);

    public Task<IReadOnlyList<CharacterRuleSystem>> ListRuleSystemsWithDeletedAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<CharacterRuleSystem>>(
        [
            .. _characters.Select(character => new CharacterRuleSystem(
                character.RuleSystemId, character.StateVersion.MajorLine, character.CampaignId, character.RefusedMigrations)),
        ]);

    public Task AddAsync(Character character, CancellationToken cancellationToken)
    {
        _characters.Add(character);
        return Task.CompletedTask;
    }

    public int UpdateCount { get; private set; }

    public Task UpdateAsync(Character character, CancellationToken cancellationToken)
    {
        UpdateCount++;
        if (FailingSaves.TryDequeue(out var stored))
        {
            IsUnreadable = stored is null;
            if (stored is not null)
            {
                _characters[_characters.FindIndex(known => known.Id == stored.Id)] = stored;
            }

            throw new InvalidOperationException("The database is gone.");
        }

        if (!CompetingSaves.TryDequeue(out var winner))
        {
            return Task.CompletedTask;
        }

        _characters[_characters.FindIndex(known => known.Id == winner.Id)] = winner;
        throw new ConcurrentChangeException();
    }
}
