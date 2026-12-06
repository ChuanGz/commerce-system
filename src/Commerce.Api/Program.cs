using Commerce.Api.Infrastructure;
using Commerce.Api.Modules.Cart;
using Commerce.Api.Modules.Catalog;
using Commerce.Api.Modules.Fulfillment;
using Commerce.Api.Modules.Inventory;
using Commerce.Api.Modules.Notifications;
using Commerce.Api.Modules.Ordering;
using Commerce.Api.Modules.Payments;
using Commerce.Api.Modules.Pricing;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHealthChecks().AddDbContextCheck<CommerceDbContext>();
builder.Services.AddDbContext<CommerceDbContext>(options =>
    options.UseSqlite(builder.Configuration.GetConnectionString("Commerce")
        ?? "Data Source=commerce.db"));
builder.Services.AddStorefrontCors();
builder.Services
    .AddCatalogModule()
    .AddPricingModule()
    .AddInventoryModule()
    .AddCartModule()
    .AddOrderingModule()
    .AddPaymentsModule()
    .AddFulfillmentModule()
    .AddNotificationsModule();

var app = builder.Build();

app.UseCorrelationId();
app.UseCors(StorefrontCors.PolicyName);
app.UseSwagger();
app.UseSwaggerUI();
app.MapHealthChecks("/health");
app.MapCatalogEndpoints();
app.MapOrderingEndpoints();
app.MapFulfillmentEndpoints();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CommerceDbContext>();
    await db.Database.MigrateAsync();
    await SeedData.EnsureSeededAsync(db);
}

app.Run();

public partial class Program;
