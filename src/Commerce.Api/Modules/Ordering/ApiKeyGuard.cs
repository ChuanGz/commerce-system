using System.Security.Cryptography;
using System.Text;

namespace Commerce.Api.Modules.Ordering;

/// <summary>Legacy X-API-Key gate for checkout and timeline, kept until ECOM-05.</summary>
public static class ApiKeyGuard
{
    public static IResult? Require(HttpContext context, IConfiguration configuration)
    {
        var expected = configuration["Commerce:ApiKey"];
        if (string.IsNullOrWhiteSpace(expected))
        {
            return Results.Problem(
                "Mutation API is disabled until Commerce__ApiKey is configured.",
                statusCode: 503);
        }

        return context.Request.Headers.TryGetValue("X-API-Key", out var provided)
            && CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(provided.ToString()),
                Encoding.UTF8.GetBytes(expected))
            ? null
            : Results.Unauthorized();
    }
}
