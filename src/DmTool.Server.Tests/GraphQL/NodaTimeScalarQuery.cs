using NodaTime;

namespace DmTool.Server.Tests.GraphQL;

public sealed class NodaTimeScalarQuery
{
    public static readonly Instant SampleInstant = Instant.FromUtc(2026, 12, 15, 18, 30);
    public static readonly LocalDate SampleDate = new(2026, 12, 15);
    public static readonly LocalTime SampleTime = new(19, 0);
    public static readonly LocalDateTime SampleDateTime = new(2026, 12, 15, 19, 0);
    public static readonly Duration SampleDuration = Duration.FromMinutes(90);

    public Instant GetInstant() => SampleInstant;

    public LocalDate GetLocalDate() => SampleDate;

    public LocalTime GetLocalTime() => SampleTime;

    public LocalDateTime GetLocalDateTime() => SampleDateTime;

    public Duration GetDuration() => SampleDuration;

    public Instant EchoInstant(Instant value) => value;

    public LocalDate EchoLocalDate(LocalDate value) => value;

    public LocalTime EchoLocalTime(LocalTime value) => value;

    public LocalDateTime EchoLocalDateTime(LocalDateTime value) => value;

    public Duration EchoDuration(Duration value) => value;
}
