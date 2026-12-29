namespace DmTool.Application.Characters.Workflows;

internal sealed record OptionView(string? Reason, bool IsRecommended, string? Description, string? Confirm)
{
    public bool IsAvailable => Reason is null;
}
