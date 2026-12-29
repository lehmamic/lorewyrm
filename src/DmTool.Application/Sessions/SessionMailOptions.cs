using NodaTime;

namespace DmTool.Application.Sessions;

public sealed record SessionMailOptions(Duration QuietPeriod)
{
    public const string Section = "SessionMails";

    public static readonly Duration DefaultQuietPeriod = Duration.FromMinutes(5);
}
