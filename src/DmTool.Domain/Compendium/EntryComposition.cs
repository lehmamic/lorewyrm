namespace DmTool.Domain.Compendium;

public sealed record EntryComposition(
    EntryView Shown,
    EntryLayer? Srd,
    IReadOnlyList<string> Overridden,
    IReadOnlyList<string> Omitted,
    IReadOnlyList<string> Received)
{
    public IReadOnlyList<string> OmitsWithoutEffect =>
    [
        .. Shown.Layer.Omits.Where(omit =>
            !Omitted.Any(part => EntryPart.Covers(omit, part))
            || Shown.Layer.Omits.Any(wider => wider != omit && EntryPart.Covers(wider, omit))),
    ];
}
