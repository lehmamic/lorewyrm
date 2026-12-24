using System.Diagnostics;

namespace DmTool.AppHost;

internal static class FetchedPlugins
{
    public static string? Problem(string repositoryRoot)
    {
        using var check = Process.Start(new ProcessStartInfo("node", ["tooling/fetch-plugins.ts", "--check"])
        {
            WorkingDirectory = repositoryRoot,
            RedirectStandardError = true,
        })!;
        var error = check.StandardError.ReadToEnd();
        check.WaitForExit();

        return check.ExitCode == 0 ? null : error.Trim();
    }
}
