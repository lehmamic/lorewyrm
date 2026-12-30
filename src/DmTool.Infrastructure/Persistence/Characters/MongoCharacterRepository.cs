using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Characters;

internal sealed class MongoCharacterRepository(IMongoDatabase database) : ICharacterRepository
{
    private static readonly BsonDocument[] ToOutline =
    [
        new("$set", new BsonDocument
        {
            // Whether there is a state decides who sees the character
            ["state"] = new BsonDocument("$cond", new BsonArray
            {
                new BsonDocument("$eq", new BsonArray { new BsonDocument("$type", "$state"), "string" }), "{}", BsonNull.Value,
            }),
            ["draft"] = BsonNull.Value,
            ["version"] = OutlineVersion.NeverStored,
        }),
        new("$unset", new BsonArray { "play", "calculation", "migrationHold", "refusedMigrations", "additions", "removedAdditions" }),
    ];

    private readonly IMongoCollection<CharacterDocument> _characters =
        database.GetCollection<CharacterDocument>(CharacterDocument.CollectionName);

    public async Task<Character?> FindByIdAsync(CharacterId id, CancellationToken cancellationToken)
    {
        var document = await _characters.Find(character => character.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToCharacter();
    }

    public async Task<IReadOnlyList<Character>> FindByIdsAsync(
        IReadOnlyCollection<CharacterId> ids, CancellationToken cancellationToken)
    {
        var documents = await _characters.Find(character => ids.Contains(character.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToCharacter())];
    }

    public async Task<IReadOnlyList<Character>> ListByCampaignAsync(
        CampaignId campaignId, CancellationToken cancellationToken)
    {
        CampaignId? campaign = campaignId;
        var documents = await _characters
            .Find(character => character.DeletedAt == null && character.CampaignId == campaign)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCharacter())];
    }

    public async Task<IReadOnlyList<Character>> ListOutlinesByCampaignAsync(
        CampaignId campaignId, CancellationToken cancellationToken)
    {
        CampaignId? campaign = campaignId;
        var found = _characters.Aggregate()
            .Match(character => character.DeletedAt == null && character.CampaignId == campaign);
        var documents = await ToOutline
            .Aggregate(found, (stages, stage) => stages.AppendStage<CharacterDocument>(stage))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCharacter())];
    }

    public async Task<IReadOnlyList<Character>> ListByOwnerAsync(UserId ownerId, CancellationToken cancellationToken)
    {
        UserId? owner = ownerId;
        var documents = await _characters
            .Find(character => character.DeletedAt == null && character.OwnerId == owner)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCharacter())];
    }

    public async Task<IReadOnlyList<Character>> ListByImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        ImageId? image = imageId;
        var documents = await _characters
            .Find(character => character.DeletedAt == null
                               && (character.AvatarImageId == image || character.CoverImageId == image))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCharacter())];
    }

    public async Task<IReadOnlyList<CharacterMigrationCandidate>> ListMigrationCandidatesAsync(
        RuleSystemId systemId, CampaignId? campaignId, PluginVersion target, CancellationToken cancellationToken)
    {
        var (system, version) = (systemId.Value, target.Value);
        var documents = await _characters
            .Find(character => character.DeletedAt == null
                               && character.RuleSystemId == system
                               && character.StateVersion != version
                               && (campaignId == null || character.CampaignId == campaignId))
            .Project(character => new { character.Id, character.StateVersion, character.MigrationHold, character.RefusedMigrations })
            .ToListAsync(cancellationToken);

        return
        [
            .. documents.Select(document => new CharacterMigrationCandidate(
                document.Id,
                PluginVersion.From(document.StateVersion ?? FormerStateVersion.Value),
                RefusedMigrations.Of(
                    document.RefusedMigrations?.Select(hold => hold.ToHold()), document.MigrationHold?.ToHold()))),
        ];
    }

    public async Task<IReadOnlyList<CharacterRuleSystem>> ListRuleSystemsWithDeletedAsync(CancellationToken cancellationToken)
    {
        var documents = await _characters.Find(_ => true)
            .Project(character => new
            {
                character.RuleSystemId,
                character.StateVersion,
                Calculated = character.Calculation == null ? null : character.Calculation.PluginVersion,
                character.CampaignId,
                character.RefusedMigrations,
                character.MigrationHold,
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. documents.Select(document => new CharacterRuleSystem(
                RuleSystemId.From(document.RuleSystemId),
                PluginVersion.From(document.StateVersion ?? document.Calculated ?? FormerStateVersion.Value).MajorLine,
                document.CampaignId,
                RefusedMigrations.Of(
                    document.RefusedMigrations?.Select(hold => hold.ToHold()), document.MigrationHold?.ToHold()))),
        ];
    }

    public Task AddAsync(Character character, CancellationToken cancellationToken) =>
        _characters.InsertOneAsync(CharacterDocument.From(character), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Character character, CancellationToken cancellationToken)
    {
        var loaded = character.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _characters.ReplaceOneAsync(
            document => document.Id == character.Id && document.Version == loaded,
            CharacterDocument.From(character) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        character.MarkSaved(next);
    }
}
