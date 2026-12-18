using System.Globalization;

namespace DmTool.Domain.RulePlugins.Themes;

public sealed record ContrastViolation(ThemeMode Mode, string Foreground, string Background, double Ratio, double Minimum)
{
    public static string Format(double ratio) =>
        (Math.Floor((ratio * 100) + 1e-9) / 100).ToString("0.00", CultureInfo.InvariantCulture);

    public override string ToString()
    {
        var mode = Mode == ThemeMode.Dark ? "dark" : "light";
        var minimum = Minimum.ToString(CultureInfo.InvariantCulture);
        return $"theme {mode}: {Foreground} on {Background} is {Format(Ratio)}, needs {minimum}";
    }
}
