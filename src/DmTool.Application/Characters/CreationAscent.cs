using System.Text.Json.Nodes;
using DmTool.Application.Characters.Workflows;
using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Characters;

// A creation that starts higher goes on with the level-ups that a finished character would start
internal static class CreationAscent
{
    public static async Task<NextLevel?> FindNextAsync(
        Character character, RulePlugin plugin, CharacterRuleSession session, CancellationToken cancellationToken)
    {
        var draft = character.RequireDraft();
        if (character.State is not null
            || CharacterState.LevelOf(draft.State) >= CharacterState.StartLevelOf(draft.State))
        {
            return null;
        }

        var state = CharacterState.Read(draft.State, character.RuleSystemId);
        var available = PluginWorkflow.AllOf(plugin.Pack)
            .Where(workflow => workflow.Kind == PluginWorkflow.Advance && workflow.IsAvailableTo(state))
            .ToList();
        var waiting = draft.CreationLevels.Waiting.LastOrDefault();
        if (available.Find(workflow => workflow.Id == waiting?.WorkflowId) is { } former)
        {
            return new NextLevel(former, await ResumeAsync(waiting!, draft.State, former, plugin, session, cancellationToken));
        }

        return available is [var first, ..] ? new NextLevel(first, CharacterState.ForWorkflow(draft.State, first)) : null;
    }

    private static async Task<string> ResumeAsync(
        WaitingLevel waiting,
        string finished,
        PluginWorkflow workflow,
        RulePlugin plugin,
        CharacterRuleSession session,
        CancellationToken cancellationToken)
    {
        var rebased = CharacterState.Rebase(
            waiting.State,
            CharacterState.ForWorkflow(waiting.Base, workflow),
            CharacterState.ForWorkflow(finished, workflow),
            workflow);
        var editor = new CharacterDraftEditor(
            JsonNode.Parse(waiting.State)!.AsObject(),
            CharacterState.ValuesOf(finished),
            id => session.FindEntryAsync(id, cancellationToken),
            EntryLevels.Of(plugin.Pack),
            ids => session.LoadAllAsync(ids, cancellationToken));
        await editor.RebaseAsync(JsonNode.Parse(rebased)!.AsObject());
        return editor.Character.ToJsonString();
    }
}
