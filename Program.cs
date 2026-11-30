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

app.MapPost("/api/routes", async (HttpRequest req) =>
{
    var apiKey = req.Headers["X-Goog-Api-Key"].ToString();
    using var reader = new StreamReader(req.Body);
    var body = await reader.ReadToEndAsync();

    using var http = new HttpClient();
    using var msg = new HttpRequestMessage(HttpMethod.Post, "https://routes.googleapis.com/directions/v2:computeRoutes");
    msg.Headers.Add("X-Goog-Api-Key", apiKey);
    msg.Headers.Add("X-Goog-FieldMask", "routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline,routes.travelAdvisory.speedReadingIntervals,routes.travelAdvisory.tollInfo");
    msg.Content = new StringContent(body, System.Text.Encoding.UTF8, "application/json");

    var res = await http.SendAsync(msg);
    var json = await res.Content.ReadAsStringAsync();
    return Results.Content(json, "application/json", statusCode: (int)res.StatusCode);
});

var cachedFuelPrices = new { benzin = 45.20, dizel = 44.50, lpg = 25.80, updatedAt = DateTime.MinValue };
app.MapGet("/api/fuel-prices", async () =>
{
    if ((DateTime.UtcNow - cachedFuelPrices.updatedAt).TotalHours < 6)
        return Results.Ok(cachedFuelPrices);

    try
    {
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
        http.DefaultRequestHeaders.Add("User-Agent", "Mozilla/5.0");
        var html = await http.GetStringAsync("https://www.petrolofisi.com.tr/akaryakit-fiyatlari");
        var idx = html.IndexOf("ISTANBUL", StringComparison.OrdinalIgnoreCase);
        var slice = idx >= 0 ? html.Substring(idx, Math.Min(1500, html.Length - idx)) : html;
        var matches = System.Text.RegularExpressions.Regex.Matches(slice, @">(\d{2}[,\.]\d{2})");
        var nums = matches.Select(m => double.Parse(m.Groups[1].Value.Replace(',', '.'), System.Globalization.CultureInfo.InvariantCulture)).ToList();
        if (nums.Count >= 6)
        {
            cachedFuelPrices = new { benzin = nums[0], dizel = nums[1], lpg = nums[5], updatedAt = DateTime.UtcNow };
        }
    }
    catch { /* fallback to cached defaults */ }

    return Results.Ok(cachedFuelPrices);
});

app.Run();
