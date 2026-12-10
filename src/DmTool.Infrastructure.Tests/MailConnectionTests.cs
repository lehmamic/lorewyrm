using DmTool.Infrastructure.Mail;
using MailKit.Security;

namespace DmTool.Infrastructure.Tests;

public sealed class MailConnectionTests
{
    [Fact]
    public void APlainSmtpEndpointUsesStartTlsWhenOffered()
    {
        var connection = MailConnection.Parse("Endpoint=smtp://localhost:1025;From=noreply@lorewyrm.local");

        Assert.Equal(
            new MailConnection(
                "localhost",
                1025,
                SecureSocketOptions.StartTlsWhenAvailable,
                null,
                null,
                "noreply@lorewyrm.local",
                "Lorewyrm"),
            connection);
    }

    [Fact]
    public void AnSmtpEndpointWithoutPortUsesTheSubmissionPortWithCredentials()
    {
        var connection = MailConnection.Parse(
            "Endpoint=smtp://live.smtp.mailtrap.io;Username=api;Password=secret;From=hello@example.org;FromName=Wyrm");

        Assert.Equal(("live.smtp.mailtrap.io", 587, SecureSocketOptions.StartTlsWhenAvailable), (connection.Host, connection.Port, connection.Security));
        Assert.Equal(("api", "secret", "Wyrm"), (connection.UserName, connection.Password, connection.FromName));
    }

    [Fact]
    public void AnSmtpsEndpointConnectsOverTls()
    {
        var connection = MailConnection.Parse("Endpoint=smtps://smtp.example.org;From=hello@example.org");

        Assert.Equal(("smtp.example.org", 465, SecureSocketOptions.SslOnConnect), (connection.Host, connection.Port, connection.Security));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("From=hello@example.org")]
    [InlineData("Endpoint=http://example.org;From=hello@example.org")]
    [InlineData("Endpoint=smtp://example.org")]
    public void AnIncompleteConnectionStringIsRejected(string? connectionString) =>
        Assert.Throws<InvalidOperationException>(() => MailConnection.Parse(connectionString));
}
