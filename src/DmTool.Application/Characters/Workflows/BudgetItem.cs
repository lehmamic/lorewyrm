using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Twin of budget.ts of the app
internal sealed record BudgetItem(string Target, int Min, IReadOnlyList<int> Costs)
{
    public int Highest => Min + Costs.Count - 1;

    public static BudgetItem Read(JsonElement item) =>
        new(
            item.GetProperty("target").GetString()!,
            item.GetProperty("min").GetInt32(),
            [.. item.GetProperty("costs").EnumerateArray().Select(cost => cost.GetInt32())]);

    public int Base(int current, int spent)
    {
        var value = Math.Min(Highest, Math.Max(Min, current));
        if (spent == 0)
        {
            return value;
        }

        var cost = CostOf(value) - spent;
        var index = Enumerable.Range(0, Costs.Count).FirstOrDefault(candidate => Costs[candidate] == cost, -1);
        return index < 0 ? Min : Min + index;
    }

    public int Points(int start, int value) => CostOf(value) - CostOf(start);

    // The value that the points reach, null when no step of the costs takes exactly this many
    public int? Reached(int start, int points)
    {
        var value = start;
        while (value < Highest && Points(start, value + 1) <= points)
        {
            value++;
        }

        return Points(start, value) == points ? value : null;
    }

    private int CostOf(int value) => Costs[Math.Min(value, Highest) - Min];
}
