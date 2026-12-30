using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Cleanups;
using DmTool.Domain.Compendium;
using DmTool.Domain.Encounters;
using DmTool.Domain.Images;
using DmTool.Domain.Invitations;
using DmTool.Domain.Migrations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Conventions;
using MongoDB.Bson.Serialization.Serializers;

namespace DmTool.Infrastructure.Persistence.Serialization;

internal static class MongoSerialization
{
    private static readonly Lock Gate = new();
    private static bool _registered;

    public static void Register()
    {
        lock (Gate)
        {
            if (_registered)
            {
                return;
            }

            BsonSerializer.TryRegisterSerializer(new GuidSerializer(GuidRepresentation.Standard));
            BsonSerializer.TryRegisterSerializer(new InstantSerializer());
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<UserId>(UserId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CampaignId>(CampaignId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<WorldId>(WorldId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<ImageId>(ImageId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CharacterId>(CharacterId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CharacterAdditionId>(CharacterAdditionId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CharacterSecretId>(CharacterSecretId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<StatblockId>(StatblockId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<ArticleId>(ArticleId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<InvitationId>(InvitationId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<BookLicenseId>(BookLicenseId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<BookUnlockId>(BookUnlockId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<SessionId>(SessionId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<SessionLogId>(SessionLogId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<DateProposalId>(DateProposalId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<PrepTaskId>(PrepTaskId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<SessionPathStepId>(SessionPathStepId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<FighterId>(FighterId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<EncounterId>(EncounterId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CombatantId>(CombatantId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<HazardId>(HazardId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<NotificationId>(NotificationId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<MigrationRunId>(MigrationRunId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new GuidIdSerializer<CleanupId>(CleanupId.From, id => id.Value));
            BsonSerializer.TryRegisterSerializer(new LocalTimeSerializer());
            BsonSerializer.TryRegisterSerializer(new LocalDateTimeSerializer());

            var persistenceNamespace = typeof(MongoSerialization).Namespace![..^".Serialization".Length];
            ConventionRegistry.Register(
                "dmtool",
                new ConventionPack
                {
                    new CamelCaseElementNameConvention(),
                    new IgnoreExtraElementsConvention(true),
                    new EnumRepresentationConvention(BsonType.String, topLevelOnly: false),
                },
                type => type.Namespace?.StartsWith(persistenceNamespace, StringComparison.Ordinal) == true);

            _registered = true;
        }
    }
}
