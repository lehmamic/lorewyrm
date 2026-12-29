namespace DmTool.Application.Characters.Workflows;

internal sealed record OptionPaging(string? Search, int Offset, int Limit)
{
    public const int DefaultLimit = 30;
    public const int MaxLimit = 100;
}
