using System.Globalization;

namespace DmTool.Domain.RulePlugins.Themes;

public readonly record struct HexColor(byte Red, byte Green, byte Blue)
{
    public static readonly HexColor Black = new(0, 0, 0);

    public static HexColor Parse(string value) =>
        value is ['#', _, _, _, _, _, _]
        && int.TryParse(value.AsSpan(1), NumberStyles.AllowHexSpecifier, CultureInfo.InvariantCulture, out var color)
            ? new HexColor((byte)(color >> 16), (byte)(color >> 8), (byte)color)
            : throw new DomainException($"'{value}' is not a color (#rrggbb).");

    public HexColor Mix(HexColor other, int percent) =>
        new(Mix(Red, other.Red, percent), Mix(Green, other.Green, percent), Mix(Blue, other.Blue, percent));

    public double ContrastTo(HexColor other)
    {
        var (first, second) = (Luminance(), other.Luminance());
        return (Math.Max(first, second) + 0.05) / (Math.Min(first, second) + 0.05);
    }

    public override string ToString() => $"#{Red:x2}{Green:x2}{Blue:x2}";

    private static byte Mix(byte from, byte to, int percent) => (byte)(((from * (100 - percent)) + (to * percent) + 50) / 100);

    private double Luminance() => (0.2126 * Linear(Red)) + (0.7152 * Linear(Green)) + (0.0722 * Linear(Blue));

    private static double Linear(byte value)
    {
        var channel = value / 255d;
        return channel <= 0.04045 ? channel / 12.92 : Math.Pow((channel + 0.055) / 1.055, 2.4);
    }
}
