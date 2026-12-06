using System.Net;
using Commerce.Api.Modules.Cart;
using Commerce.Api.Modules.Fulfillment;
using Commerce.Api.Modules.Inventory;
using Commerce.Api.Modules.Notifications;
using Commerce.Api.Modules.Payments;
using Commerce.Api.Modules.Pricing;
using Microsoft.Extensions.DependencyInjection;

namespace Commerce.Api.Tests;

public sealed class FoundationTests(CommerceApiFactory factory)
    : IClassFixture<CommerceApiFactory>
{
    private const string TestOperatorKey = "operator-test-key-7f3a";

    private HttpClient ClientWithKey(string? key) => factory
        .WithWebHostBuilder(builder =>
        {
            if (key is not null)
            {
                builder.UseSetting("Commerce:OperatorKey", key);
            }
        })
        .CreateClient();

    private static HttpRequestMessage OperatorRequest(string? header)
    {
        var message = new HttpRequestMessage(HttpMethod.Get, "/api/operator/orders");
        if (header is not null)
        {
            message.Headers.Add("X-Operator-Key", header);
        }

        return message;
    }

    [Fact]
    public async Task Operator_route_without_header_is_unauthorized()
    {
        using var response = await ClientWithKey(TestOperatorKey).SendAsync(OperatorRequest(null));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Operator_route_with_wrong_key_is_forbidden()
    {
        using var response = await ClientWithKey(TestOperatorKey).SendAsync(OperatorRequest("wrong"));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Operator_route_with_correct_key_returns_empty_items()
    {
        using var response = await ClientWithKey(TestOperatorKey)
            .SendAsync(OperatorRequest(TestOperatorKey));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("\"items\":[]", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Operator_route_is_unauthorized_for_every_request_when_key_unset()
    {
        var client = ClientWithKey(null);
        foreach (var header in new string?[] { null, "", "anything", TestOperatorKey })
        {
            using var response = await client.SendAsync(OperatorRequest(header));
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
    }

    [Fact]
    public void Every_module_registration_resolves()
    {
        using var scope = factory.Services.CreateScope();
        var sp = scope.ServiceProvider;
        Assert.IsType<PricingService>(sp.GetRequiredService<IPricingService>());
        Assert.IsType<InventoryService>(sp.GetRequiredService<IInventoryService>());
        Assert.IsType<CartService>(sp.GetRequiredService<ICartService>());
        Assert.IsType<LocalPaymentAdapter>(sp.GetRequiredService<IPaymentProvider>());
        Assert.IsType<LocalShipmentStub>(sp.GetRequiredService<IShipmentProvider>());
        Assert.IsType<SqliteNotificationOutbox>(sp.GetRequiredService<INotificationOutbox>());
        Assert.NotNull(sp.GetRequiredService<Commerce.Api.Modules.Ordering.CheckoutService>());
    }

    [Fact]
    public async Task Health_echoes_correlation_id_and_allows_storefront_origin()
    {
        var client = factory.CreateClient();
        var message = new HttpRequestMessage(HttpMethod.Get, "/health");
        message.Headers.Add("X-Correlation-Id", "corr-123");
        message.Headers.Add("Origin", "http://127.0.0.1:4200");
        using var response = await client.SendAsync(message);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("corr-123", response.Headers.GetValues("X-Correlation-Id").Single());
        Assert.Equal("http://127.0.0.1:4200",
            response.Headers.GetValues("Access-Control-Allow-Origin").Single());
        Assert.Contains("X-Correlation-Id",
            response.Headers.GetValues("Access-Control-Expose-Headers").Single());
    }
}
