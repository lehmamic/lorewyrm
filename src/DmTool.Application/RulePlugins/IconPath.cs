using System.Text.RegularExpressions;

namespace DmTool.Application.RulePlugins;

internal static partial class IconPath
{
    public static bool IsValid(string path)
    {
        var position = End(Space(), path, 0) ?? 0;
        if (position >= path.Length || char.ToLowerInvariant(path[position]) != 'm')
        {
            return false;
        }

        while (position < path.Length)
        {
            var command = char.ToLowerInvariant(path[position]);
            if (ArgumentCount(command) is not { } count)
            {
                return false;
            }

            position = End(Space(), path, position + 1) ?? path.Length;
            if (count == 0)
            {
                continue;
            }

            var read = 0;
            while (true)
            {
                var isFlag = command == 'a' && read % count is 3 or 4;
                var start = read == 0 ? position : End(Separator(), path, position) ?? position;
                if (End(isFlag ? Flag() : Number(), path, start) is not { } end)
                {
                    break;
                }

                position = end;
                read++;
            }

            if (read == 0 || read % count != 0)
            {
                return false;
            }

            position = End(Space(), path, position) ?? path.Length;
        }

        return true;
    }

    private static int? ArgumentCount(char command) => command switch
    {
        'z' => 0,
        'h' or 'v' => 1,
        'm' or 'l' or 't' => 2,
        's' or 'q' => 4,
        'c' => 6,
        'a' => 7,
        _ => null,
    };

    private static int? End(Regex token, string text, int start)
    {
        var match = token.Match(text, start);
        return match.Success ? match.Index + match.Length : null;
    }

    [GeneratedRegex(@"\G[\t\n\r ]*")]
    private static partial Regex Space();

    [GeneratedRegex(@"\G[\t\n\r ]*,?[\t\n\r ]*")]
    private static partial Regex Separator();

    [GeneratedRegex(@"\G[+-]?(?:[0-9]*\.[0-9]+|[0-9]+)(?:[eE][+-]?[0-9]+)?")]
    private static partial Regex Number();

    [GeneratedRegex(@"\G[01]")]
    private static partial Regex Flag();
}
