using System.Text.RegularExpressions;
using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Invitations;
using DmTool.Application.Mail;
using DmTool.Domain.Authorization;

namespace DmTool.Application.Tests.Invitations;

public sealed partial class InvitationMailTests
{
    private const string Link = "https://lorewyrm.example/invitations/token-1";

    private static readonly PublicAddress Address = new("https://lorewyrm.example");

    [Theory]
    [InlineData("de", "Hanna lädt dich zur Kampagne „Krone“ ein", "mitzuleiten", "lang=\"de\"")]
    [InlineData("de-CH", "Hanna lädt dich zur Kampagne „Krone“ ein", "mitzuleiten", "lang=\"de\"")]
    [InlineData("en", "Hanna invites you to the campaign “Krone”", "as a game master", "lang=\"en\"")]
    [InlineData("fr", "Hanna invites you to the campaign “Krone”", "as a game master", "lang=\"en\"")]
    [InlineData(null, "Hanna invites you to the campaign “Krone”", "as a game master", "lang=\"en\"")]
    public void FollowsTheLocaleAndFallsBackToEnglish(string? locale, string subject, string body, string htmlLanguage)
    {
        var mail = ToCampaign(locale, "Hanna", "Krone");

        Assert.Equal(subject, mail.Subject);
        Assert.Contains(body, mail.Text, StringComparison.Ordinal);
        Assert.Contains(htmlLanguage, mail.Html, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(null)]
    [InlineData(" ")]
    public void WorksWithoutTheNameOfTheInviter(string? inviter)
    {
        Assert.Equal("Invitation to the campaign “Krone”", ToCampaign("en", inviter, "Krone").Subject);
        Assert.Equal("Einladung zur Welt „Aerthos“", ToWorld("de", inviter).Subject);
    }

    [Fact]
    public void EncodesNamesAndKeepsThemOnOneLine()
    {
        var mail = ToCampaign("en", "<b>Eve</b>\r\nBcc: x@example.com", "<script>alert(1)</script>");

        Assert.DoesNotContain("<b>", mail.Html, StringComparison.Ordinal);
        Assert.DoesNotContain("<script>", mail.Html, StringComparison.Ordinal);
        Assert.Contains("&lt;script&gt;", mail.Html, StringComparison.Ordinal);
        Assert.DoesNotContain(mail.Subject, char.IsControl);
    }

    [Fact]
    public void CarriesTheLogoAndTheLinkInBothParts()
    {
        var mail = ToWorld("en", "Hanna");

        Assert.Contains(Link, mail.Text, StringComparison.Ordinal);
        Assert.Contains($"href=\"{Link}\"", mail.Html, StringComparison.Ordinal);
        Assert.Contains("src=\"https://lorewyrm.example/mail/lorewyrm-logo.png\" alt=\"Lorewyrm\"", mail.Html, StringComparison.Ordinal);
    }

    [Fact]
    public void UsesOnlyColorsOfTheDesignSystem()
    {
        var tokens = HexColor().Matches(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "primitives.css")))
            .Select(match => match.Value).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var used = HexColor().Matches(ToWorld("en", "Hanna").Html).Select(match => match.Value).Distinct().ToArray();

        Assert.NotEmpty(used);
        Assert.All(used, color => Assert.Contains(color, tokens));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("lorewyrm.example")]
    [InlineData("ftp://lorewyrm.example")]
    public void RefusesAPublicAddressThatIsNoWebUrl(string? url) =>
        Assert.Throws<InvalidOperationException>(() => new PublicAddress(url));

    private static MailMessage ToCampaign(string? locale, string? inviter, string campaign) =>
        MailLayout.Render(
            "cleo@example.com",
            InvitationMail.ToCampaign(MailLanguages.From(locale), inviter, campaign, CampaignRole.GameMaster, Link),
            Address);

    private static MailMessage ToWorld(string? locale, string? inviter) =>
        MailLayout.Render(
            "cleo@example.com", InvitationMail.ToWorld(MailLanguages.From(locale), inviter, "Aerthos", Link), Address);

    [GeneratedRegex("#[0-9a-fA-F]{6}")]
    private static partial Regex HexColor();
}
