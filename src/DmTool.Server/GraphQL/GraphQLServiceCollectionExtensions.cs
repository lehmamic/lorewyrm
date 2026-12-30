using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Appearances;
using DmTool.Application.Articles;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters;
using DmTool.Application.Encounters;
using DmTool.Application.Invitations;
using DmTool.Application.Sessions.Commands.ChangeSessionFight;
using DmTool.Application.Sessions.Commands.MarkSessionFightLoot;
using DmTool.Application.Sessions.Commands.ChangeSessionPath;
using DmTool.Application.Sessions.Commands.ChangeSessionPrepTasks;
using DmTool.Application.Sessions.Commands.StartSessionFight;
using DmTool.Application.Worlds;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Encounters;
using DmTool.Domain.Invitations;
using DmTool.Domain.Migrations;
using DmTool.Domain.Notifications;
using DmTool.Domain.Sessions;
using DmTool.Domain.Statblocks;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Server.GraphQL.Errors;
using DmTool.Server.GraphQL.Ids;
using DmTool.Server.GraphQL.Links;
using DmTool.Server.GraphQL.Users;
using HotChocolate.Execution.Configuration;
using NodaTime;
using NodaTimeTypes = HotChocolate.Types.NodaTime;

namespace DmTool.Server.GraphQL;

public static class GraphQLServiceCollectionExtensions
{
    public static IHostApplicationBuilder AddApiGraphQL(this IHostApplicationBuilder builder)
    {
        builder.Services.AddSingleton<ISessionLinks, SessionLinks>();

        builder.Services
            .AddGraphQLServer()
            .AddQueryType<Query>()
            .AddTypeExtension<UserQueries>()
            .AddServerTypes()
            .AddGlobalObjectIdentification()
            .AddMutationConventions(applyToAllMutations: true)
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<WorldId>(id => id.Value, WorldId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<CampaignId>(id => id.Value, CampaignId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<ArticleId>(id => id.Value, ArticleId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<CharacterId>(id => id.Value, CharacterId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<CharacterSecretId>(id => id.Value, CharacterSecretId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<StatblockId>(id => id.Value, StatblockId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<UserId>(id => id.Value, UserId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<InvitationId>(id => id.Value, InvitationId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<SessionId>(id => id.Value, SessionId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<SessionLogId>(id => id.Value, SessionLogId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<DateProposalId>(id => id.Value, DateProposalId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<PrepTaskId>(id => id.Value, PrepTaskId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<NotificationId>(id => id.Value, NotificationId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<EncounterId>(id => id.Value, EncounterId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<CombatantId>(id => id.Value, CombatantId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<HazardId>(id => id.Value, HazardId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<SessionPathStepId>(id => id.Value, SessionPathStepId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<FighterId>(id => id.Value, FighterId.From))
            .AddNodeIdValueSerializer(new GuidIdNodeIdValueSerializer<MigrationRunId>(id => id.Value, MigrationRunId.From))
            .AddInputObjectType<AppearanceData>(descriptor => descriptor.Name("AppearanceInput"))
            .AddInputObjectType<CharacterImagesData>(descriptor => descriptor.Name("CharacterImagesInput"))
            .AddInputObjectType<WorldDraft>(descriptor => descriptor.Name("WorldDraftInput"))
            .AddInputObjectType<PartyData>(descriptor => descriptor.Name("PartyInput"))
            .AddInputObjectType<RhythmData>(descriptor => descriptor.Name("RhythmInput"))
            .AddInputObjectType<RhythmSlotData>(descriptor => descriptor.Name("RhythmSlotInput"))
            .AddInputObjectType<ArticleReferenceData>(descriptor =>
            {
                descriptor.Name("ArticleReferenceInput");
                descriptor.Field(reference => reference.TargetId).ID("Article");
            })
            .AddInputObjectType<LootItemData>(descriptor =>
            {
                descriptor.Name("LootItemInput");
                descriptor.Field(item => item.Carriers).Description(
                    "How many of an encounter row have it, 0 for each of them. Null keeps what is saved for this item. Not for NPCs.");
                descriptor.Field(item => item.Count).Description(
                    "How many of the entry each carrier has. Null keeps what is saved for this item, otherwise 1. A text says its amount itself.");
            })
            .AddInputObjectType<NpcDetailsData>(descriptor => descriptor.Name("NpcDetailsInput"))
            .AddInputObjectType<ArticleTextData>(descriptor => descriptor.Name("ArticleTextInput"))
            .AddInputObjectType<ArticleNpcTextsData>(descriptor => descriptor.Name("ArticleNpcTextsInput"))
            .AddInputObjectType<NpcStatblockData>(descriptor =>
            {
                descriptor.Name("NpcStatblockInput");
                descriptor.Field(statblock => statblock.StatblockId).ID("Statblock");
                descriptor.Field(statblock => statblock.CharacterId).ID("Character");
                descriptor.Field(statblock => statblock.Choices).Description(
                    "What is picked for the choices of a compendium entry. Left out, the same entry keeps its picks and another stat block has none.");
                descriptor.Field(statblock => statblock.DropsUnofferedChoices).Description(
                    "Saves the picks that the entry still offers instead of refusing all of them because of one.");
            })
            .AddInputObjectType<NpcStatblockChoiceData>(descriptor => descriptor.Name("NpcStatblockChoiceInput"))
            .AddInputObjectType<CombatantData>(descriptor =>
            {
                descriptor.Name("CombatantInput");
                descriptor.Field(combatant => combatant.Id).ID("Combatant");
                descriptor.Field(combatant => combatant.StatblockId).ID("Statblock");
                descriptor.Field(combatant => combatant.NpcId).ID("Article");
            })
            .AddInputObjectType<HazardData>(descriptor =>
            {
                descriptor.Name("HazardInput");
                descriptor.Field(hazard => hazard.Id).ID("Hazard");
            })
            .AddInputObjectType<FightSelectionData>(descriptor =>
            {
                descriptor.Name("FightSelectionInput");
                descriptor.Description("Who takes part in this fight only. Who is not listed follows the encounter.");
            })
            .AddInputObjectType<FightCharacterChoiceData>(descriptor =>
            {
                descriptor.Name("FightCharacterChoiceInput");
                descriptor.Field(choice => choice.CharacterId).ID("Character");
            })
            .AddInputObjectType<FightCombatantChoiceData>(descriptor =>
            {
                descriptor.Name("FightCombatantChoiceInput");
                descriptor.Field(choice => choice.CombatantId).ID("Combatant");
                descriptor.Field(choice => choice.Quantity).Description("0 leaves the combatant out.");
            })
            .AddInputObjectType<PrepTaskData>(descriptor =>
            {
                descriptor.Name("PrepTaskInput");
                descriptor.Field(task => task.Id).ID("PrepTask");
            })
            .AddInputObjectType<PathStepData>(descriptor =>
            {
                descriptor.Name("PathStepInput");
                descriptor.Description("A known step by its id, a new scene or a new note.");
                descriptor.Field(step => step.Id).ID("SessionPathStep");
                descriptor.Field(step => step.SceneId).ID("Article");
            })
            .AddInputObjectType<FighterData>(descriptor =>
            {
                descriptor.Name("FighterInput");
                descriptor.Field(fighter => fighter.FighterId).ID("Fighter");
                descriptor.Field(fighter => fighter.TemporaryHitPoints)
                    .Description("Left out, the fighter keeps its temporary hit points.");
                descriptor.Field(fighter => fighter.Damage).Description(
                    "Left out, hit points, their maximum and conditions stay as they are, as for an NPC that keeps them on its article.");
                descriptor.Field(fighter => fighter.Conditions)
                    .Description("Left out, the fighter keeps its conditions.");
            })
            .AddInputObjectType<FighterConditionData>(descriptor => descriptor.Name("FighterConditionInput"))
            .AddInputObjectType<LootMarkData>(descriptor =>
            {
                descriptor.Name("LootMarkInput");
                descriptor.Description("One loot item of one fighter. Without rolls and not handed out, the mark is removed.");
                descriptor.Field(mark => mark.FighterId).ID("Fighter");
                descriptor.Field(mark => mark.EntryId).Description("Pass this or text, as the loot of the encounter has it.");
                descriptor.Field(mark => mark.Number).Description("Which of the equal items of this fighter, counted from 1.");
                descriptor.Field(mark => mark.Rolls).Description("One result per dice expression of the text.");
                descriptor.Field(mark => mark.CharacterId).ID("Character")
                    .Description("Who got it. Only for a handed out item.");
            })
            .AddInputObjectType<SceneTransitionData>(descriptor =>
            {
                descriptor.Name("SceneTransitionInput");
                descriptor.Field(transition => transition.TargetId).ID("Article");
            })
            .AddInputObjectType<InviteeData>(descriptor =>
            {
                descriptor.Name("InviteeInput");
                descriptor.Field(invitee => invitee.UserId).ID("User");
            })
            .AddErrorFilter<ClientErrorFilter>()
            .AddNodaTimeScalars();

        return builder;
    }

    internal static IRequestExecutorBuilder AddNodaTimeScalars(this IRequestExecutorBuilder builder) =>
        builder
            .AddType<NodaTimeTypes.DateTimeType>()
            .BindRuntimeType<Instant, NodaTimeTypes.DateTimeType>()
            .AddTypeConverter<Instant, OffsetDateTime>(instant => instant.WithOffset(Offset.Zero))
            .AddTypeConverter<OffsetDateTime, Instant>(value => value.ToInstant())
            .AddType<NodaTimeTypes.LocalDateType>()
            .AddType<NodaTimeTypes.LocalTimeType>()
            .AddType<NodaTimeTypes.LocalDateTimeType>()
            .AddType<NodaTimeTypes.DurationType>();
}
