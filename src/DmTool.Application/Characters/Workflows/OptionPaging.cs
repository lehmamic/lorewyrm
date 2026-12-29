namespace DmTool.Application.Characters.Workflows;

internal sealed record OptionPaging(string? Search, int Offset, int? Wanted)
{
    private const int DefaultLimit = 30;
    private const int SmallestShare = 8;
    private const int MaxLimit = 100;

    public int Limit => Math.Min(Wanted ?? DefaultLimit, MaxLimit);

    // Several lists share the size of one, so that the answer stays small
    public OptionPaging SharedBy(int lists) =>
        Wanted is null && lists > 1 ? this with { Wanted = Math.Max(DefaultLimit / lists, SmallestShare) } : this;
}
