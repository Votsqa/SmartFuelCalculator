using SmartFuelCalculator.Data;
using SmartFuelCalculator.Endpoints;
using SmartFuelCalculator.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<DatabaseInitializer>();
builder.Services.AddScoped<VehicleService>();
builder.Services.AddScoped<TripService>();
builder.Services.AddScoped<DashboardService>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var dbInitializer = scope.ServiceProvider.GetRequiredService<DatabaseInitializer>();
    await dbInitializer.InitializeAsync();
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapVehicleEndpoints();
app.MapTripEndpoints();
app.MapDashboardEndpoints();

app.Run();
