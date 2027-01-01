using System.ComponentModel;
using DmTool.Application.Characters.Commands.ChangeCharacterStep;
using DmTool.Application.Characters.Commands.CompleteCharacterWorkflowBriefly;
using DmTool.Application.Characters.Commands.DiscardCharacterWorkflow;
using DmTool.Application.Characters.Commands.ReturnToPreviousLevel;
using DmTool.Application.Characters.Commands.StartCampaignCharacter;
using DmTool.Application.Characters.Commands.StartCharacter;
using DmTool.Application.Characters.Commands.StartCharacterWorkflow;
using DmTool.Application.Characters.Commands.StartOwnCharacter;
using DmTool.Application.Characters.Play;
using DmTool.Application.Characters.Queries.GetCharacterWorkflow;
using DmTool.Application.Characters.Queries.ListCharacterWorkflows;
using DmTool.Application.Characters.Workflows;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using Mediator;
using ModelContextProtocol.Server;

namespace DmTool.Server.Mcp;

[McpServerToolType]
public sealed class CharacterWorkflowTools(IMediator mediator)
{
    private const string CharacterIdText = "The id of the character (a UUID), from list_my_characters, list_campaign_characters or a create tool.";
    private const string LocaleText = "Language of the texts, en or de.";

    private const string OpenLevelText =
        "The level that is open, from get_character_workflow_step. Pass it, so that a repeated call does not reach another level.";

    [McpServerTool(Name = "create_character")]
    [Description(
        "Creates a new character of the signed-in user that plays in no campaign and opens its creation. Continue with "
        + "get_character_workflow_step, change one step after the other with change_character_workflow_step and finish with "
        + "complete_character_workflow. For a character in a campaign use create_campaign_character.")]
    public async Task<CharacterDraftSummary> CreateCharacter(
        [Description("The rule system id, from list_rule_systems.")] string ruleSystemId,
        [Description(
            "The level the character starts at, up to the maxStartLevel of the rule system. Above 1 the creation goes on with "
            + "one level up after the other.")]
        int startLevel = 1,
        CancellationToken cancellationToken = default) =>
        CharacterDraftSummary.From(await McpErrors.TranslateAsync(() => mediator.Send(
            new StartOwnCharacterCommand(ruleSystemId, startLevel), cancellationToken)));

    [McpServerTool(Name = "create_campaign_character")]
    [Description(
        "Creates a new character in a campaign and opens its creation, at the start level of the campaign. Continue like after "
        + "create_character. By default it belongs to the signed-in user. With forCampaign the game master creates a character "
        + "of the campaign that no player owns yet.")]
    public async Task<CharacterDraftSummary> CreateCampaignCharacter(
        [Description("The id of the campaign (a UUID), from list_campaigns.")] Guid campaignId,
        [Description("True only for a game master who creates a character of the campaign without a player.")] bool forCampaign = false,
        CancellationToken cancellationToken = default) =>
        CharacterDraftSummary.From(await McpErrors.TranslateAsync(() => forCampaign
            ? mediator.Send(new StartCampaignCharacterCommand(CampaignId.From(campaignId), OwnerId: null), cancellationToken)
            : mediator.Send(new StartCharacterCommand(CampaignId.From(campaignId)), cancellationToken)));

    [McpServerTool(Name = "list_character_workflows", ReadOnly = true)]
    [Description(
        "Lists what a finished character can start, such as a level up or a change of choices, and whether each is available "
        + "now. open names the workflow that is already open with its current step; finish or discard it before starting "
        + "another one.")]
    public async Task<CharacterWorkflowsResponse> ListCharacterWorkflows(
        [Description(CharacterIdText)] Guid characterId,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ListCharacterWorkflowsQuery(CharacterId.From(characterId), locale ?? "en"), cancellationToken));

    [McpServerTool(Name = "start_character_workflow")]
    [Description(
        "Opens a workflow of a finished character, such as a level up. The character stays as it is until "
        + "complete_character_workflow. Continue with get_character_workflow_step.")]
    public async Task<CharacterDraftSummary> StartCharacterWorkflow(
        [Description(CharacterIdText)] Guid characterId,
        [Description("The id of an available workflow, from list_character_workflows.")] string workflowId,
        CancellationToken cancellationToken) =>
        CharacterDraftSummary.From(await McpErrors.TranslateAsync(() => mediator.Send(
            new StartCharacterWorkflowCommand(CharacterId.From(characterId), workflowId), cancellationToken)));

    [McpServerTool(Name = "get_character_workflow_step", ReadOnly = true)]
    [Description(
        "Shows the steps of the open workflow and one of them in detail: its choices with the keys and the options to choose "
        + "from, its list of entries, its values, texts, shop, what is gained and problems, which says what is still missing. "
        + "An option with isAvailable false cannot be taken, reason says why. One with isRepeatable can be taken again; "
        + "repeatReason says why another pick is refused now, the present one stays. Long lists come in pages (total, hasMore): "
        + "search by name, or name a choiceKey and move the offset.")]
    public async Task<CharacterWorkflowResponse> GetCharacterWorkflowStep(
        [Description(CharacterIdText)] Guid characterId,
        [Description("The step id from the list of steps. Without it the step the draft stands on.")] string? stepId = null,
        [Description("Only the choice with this key, from an earlier answer for the step.")] string? choiceKey = null,
        [Description("Only options whose name in any language contains this text.")] string? search = null,
        [Description("How many options of each list to skip.")] int offset = 0,
        [Description("How many options of each list to return, at most 100. By default 30 for one list, fewer when the step has several.")] int limit = 0,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new GetCharacterWorkflowQuery(CharacterId.From(characterId), stepId, choiceKey, search, offset, limit, locale ?? "en"),
            cancellationToken));

    [McpServerTool(Name = "change_character_workflow_step")]
    [Description(
        "Changes one step of the open workflow and saves the draft. Read the step with get_character_workflow_step first and "
        + "send only what changes. Everything is checked before it is saved; if one part is refused, nothing is saved. A step "
        + "can stay incomplete, problems says what is still missing and openSteps which steps need work. fallen lists choices "
        + "made earlier that this change removed. A choice may only appear after another one, so read the step again. NEVER "
        + "invent a roll: take the fixed value the choice offers, or the numbers the person names. Values that override the "
        + "rules, deleting and changing the owner are not offered.")]
    public async Task<CharacterStepChangeResponse> ChangeCharacterWorkflowStep(
        [Description(CharacterIdText)] Guid characterId,
        [Description("The id of the step, from get_character_workflow_step.")] string stepId,
        [Description("The name of the character, only while it is created.")] string? name = null,
        [Description(
            "The whole set of the step's list of entries, as {id, isEquipped}: exactly one for a step that selects an entry, any "
            + "number for equipment. Leave it out to keep the list. Ids from entries of the step.")]
        StepEntryChange[]? entries = null,
        [Description(
            "Choices of the step, each replaced as a whole, all empty clears it, applied in order: its key and the fields that "
            + "its takes names. options and entries are option ids, assign and spend are {target: number}, rolls are one per "
            + "die or target. An option with isRepeatable may be listed several times; an id listed one time fewer removes "
            + "its last pick with what was chosen for that pick.")]
        StepChoiceChange[]? choices = null,
        [Description("Numbers of the step's values, {key: number}, within their min and max.")]
        Dictionary<string, int>? values = null,
        [Description("Texts of the step's fields, {field id: text}; an empty text clears it.")]
        Dictionary<string, string>? texts = null,
        [Description(
            "What is bought in the shop of the step, as {entryId, bundle, quantity}: the whole quantity of that item, 0 takes it "
            + "out. bundle only for an item priced by bundles.")]
        StepPurchaseChange[]? purchases = null,
        [Description(LocaleText)] string? locale = "en",
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new ChangeCharacterStepCommand(
                CharacterId.From(characterId),
                stepId,
                new CharacterStepChanges(name, entries, choices, values, texts, purchases),
                locale ?? "en"),
            cancellationToken));

    [McpServerTool(Name = "complete_character_workflow")]
    [Description(
        "Finishes the open workflow: the character takes over the draft, and its inventory what was bought or given back. "
        + "Answers with name, level, resources such as hit points and the main calculated values. "
        + "If something is missing it answers with an error that lists it and nothing changes. "
        + "A creation with a higher start level is not finished yet while the answer has nextLevel: that level up is open now, "
        + "continue with get_character_workflow_step. "
        + "isOutOfDate true means the calculated values are from before the latest change; get_character_play after a "
        + "minute tries to calculate them again.")]
    public async Task<CharacterCompletionResponse> CompleteCharacterWorkflow(
        [Description(CharacterIdText)] Guid characterId,
        [Description(LocaleText)] string? locale = "en",
        [Description(OpenLevelText)] int? level = null,
        CancellationToken cancellationToken = default) =>
        await McpErrors.TranslateAsync(() => mediator.Send(
            new CompleteCharacterWorkflowBrieflyCommand(CharacterId.From(characterId), locale ?? "en", level), cancellationToken));

    [McpServerTool(Name = "return_to_previous_level")]
    [Description(
        "Goes back one level in a creation with a higher start level, to change what was chosen there. What was chosen on the "
        + "level above is kept and comes back when the lower level is completed again. Refused on the first level and for a "
        + "finished character.")]
    public async Task<CharacterDraftSummary> ReturnToPreviousLevel(
        [Description(CharacterIdText)] Guid characterId,
        [Description(OpenLevelText)] int? level = null,
        CancellationToken cancellationToken = default) =>
        CharacterDraftSummary.From(await McpErrors.TranslateAsync(() => mediator.Send(
            new ReturnToPreviousLevelCommand(CharacterId.From(characterId), level), cancellationToken)));

    [McpServerTool(Name = "discard_character_workflow", Destructive = true)]
    [Description(
        "Drops the open workflow of a finished character, such as a level up started by mistake, with everything chosen in it. "
        + "The character stays as it was. Refused while the character is still being created: deleting is not offered here, "
        + "the person deletes that draft in the app.")]
    public async Task<CharacterSummary> DiscardCharacterWorkflow(
        [Description(CharacterIdText)] Guid characterId, CancellationToken cancellationToken) =>
        CharacterSummary.From(await McpErrors.TranslateAsync(() => mediator.Send(
            new DiscardCharacterWorkflowCommand(CharacterId.From(characterId)), cancellationToken)));
}
