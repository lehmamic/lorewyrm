using DmTool.Domain.Articles;

namespace DmTool.Application.Statblocks;

// The twin of offeredPicks and settleStatblockChoices of the plugin API, both tested with the same cases.
internal static class StatblockPicks
{
    public static IReadOnlyList<NpcStatblockPick> Offered(
        IReadOnlyList<OfferedStatblockChoice> offered, IReadOnlyList<NpcStatblockPick> picks) =>
    [
        .. picks
            .Select(pick =>
            {
                var choice = offered.FirstOrDefault(one => one.Id == pick.Choice);

                return new NpcStatblockPick(
                    pick.Choice,
                    [
                        .. pick.Options.Distinct()
                            .Where(option => choice?.Options.Contains(option) ?? false)
                            .Take(choice?.Count ?? 0),
                    ]);
            })
            .Where(pick => pick.Options.Count > 0),
    ];

    // Why it ends: a pass only drops picks.
    public static async Task<SettledStatblockChoices> SettleAsync(
        Func<IReadOnlyList<NpcStatblockPick>, Task<IReadOnlyList<OfferedStatblockChoice>>> ask,
        IReadOnlyList<NpcStatblockPick> picks)
    {
        while (true)
        {
            var offered = await ask(picks);
            var choices = Offered(offered, picks);
            if (choices.SequenceEqual(picks))
            {
                return new SettledStatblockChoices(offered, choices);
            }

            picks = choices;
        }
    }
}
