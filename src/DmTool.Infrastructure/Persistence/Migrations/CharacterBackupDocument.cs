using DmTool.Domain.Characters;
using DmTool.Domain.Migrations;
using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.Persistence.Characters;

namespace DmTool.Infrastructure.Persistence.Migrations;

internal sealed record CharacterBackupDocument(
    string? State,
    WorkflowDraftDocument? Draft,
    string? Play,
    CharacterCalculationDocument? Calculation,
    string StateVersion,
    IReadOnlyList<CharacterAdditionDocument>? Additions = null)
{
    public static CharacterBackupDocument From(CharacterBackup backup) =>
        new(
            backup.State,
            backup.Draft is { } draft
                ? new WorkflowDraftDocument(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt)
                : null,
            backup.Play,
            backup.Calculation is { } calculation ? CharacterCalculationDocument.From(calculation) : null,
            backup.StateVersion.Value,
            CharacterAdditionDocument.FromList(backup.Additions));

    public CharacterBackup ToBackup() =>
        new(
            State,
            Draft is { } draft ? new WorkflowDraft(draft.WorkflowId, draft.StepId, draft.State, draft.UpdatedAt) : null,
            Play,
            Calculation?.ToCalculation(),
            PluginVersion.From(StateVersion),
            Additions is null ? null : [.. Additions.Select(addition => addition.ToAddition())]);
}
