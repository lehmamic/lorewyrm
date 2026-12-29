using System.Globalization;
using System.Text.RegularExpressions;
using DmTool.Application.Exceptions;

namespace DmTool.Application.Characters.Workflows;

internal sealed partial record Dice(int Count, int Sides, int Kept, int Bonus)
{
    public int Minimum => Kept + Bonus;

    public int Maximum => (Kept * Sides) + Bonus;

    public static Dice Parse(string expression)
    {
        var match = Expression().Match(expression);
        if (!match.Success)
        {
            throw new InvalidInputException($"The rule plugin has the invalid dice '{expression}'.");
        }

        var count = Number(match.Groups["count"]);
        return new Dice(
            count,
            Number(match.Groups["sides"]),
            match.Groups["keep"].Success ? Math.Min(Number(match.Groups["keep"]), count) : count,
            match.Groups["bonus"].Success ? Number(match.Groups["bonus"]) : 0);
    }

    private static int Number(Group group) => int.Parse(group.Value, CultureInfo.InvariantCulture);

    [GeneratedRegex(@"^(?<count>\d+)d(?<sides>\d+)(?:k[hl](?<keep>\d+))?(?<bonus>[+-]\d+)?$")]
    private static partial Regex Expression();
}
