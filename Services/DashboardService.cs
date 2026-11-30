using Dapper;
using SmartFuelCalculator.Data;
using SmartFuelCalculator.Models;

namespace SmartFuelCalculator.Services;

/// <summary>
/// Dashboard KPI metriklerini ve araç bazlı harcama istatistiklerini hesaplayan servis.
/// </summary>
public class DashboardService
{
    private readonly DatabaseInitializer _db;

    public DashboardService(DatabaseInitializer db)
    {
        _db = db;
    }

    public async Task<DashboardStats> GetStatsAsync()
    {
        using var conn = _db.CreateConnection();

        const string summarySql = """
            SELECT
                CAST(COALESCE(SUM(CASE WHEN IsRoundTrip = 1 THEN DistanceKm * 2 ELSE DistanceKm END), 0) AS REAL) AS TotalDistanceKm,
                CAST(COALESCE(SUM(TotalCost), 0) AS REAL) AS TotalCost,
                COUNT(*) AS TotalTrips
            FROM TripCalculations;
            """;

        var summary = await conn.QuerySingleAsync<(double TotalDistanceKm, double TotalCost, int TotalTrips)>(summarySql);

        const string vehicleSpendsSql = """
            SELECT
                v.Id AS VehicleId,
                v.Name AS VehicleName,
                v.FuelType AS FuelType,
                CAST(COALESCE(SUM(t.TotalCost), 0) AS REAL) AS TotalCost,
                CAST(COALESCE(SUM(CASE WHEN t.IsRoundTrip = 1 THEN t.DistanceKm * 2 ELSE t.DistanceKm END), 0) AS REAL) AS TotalDistanceKm,
                COUNT(t.Id) AS TripCount
            FROM Vehicles v
            LEFT JOIN TripCalculations t ON v.Id = t.VehicleId
            GROUP BY v.Id, v.Name, v.FuelType
            ORDER BY TotalCost DESC;
            """;

        var vehicleSpends = (await conn.QueryAsync<VehicleSpendSummary>(vehicleSpendsSql)).ToList();

        var avgCostPerKm = summary.TotalDistanceKm > 0
            ? Math.Round(summary.TotalCost / summary.TotalDistanceKm, 2)
            : 0;

        return new DashboardStats
        {
            TotalDistanceKm = Math.Round(summary.TotalDistanceKm, 1),
            TotalCost = Math.Round(summary.TotalCost, 2),
            TotalTrips = summary.TotalTrips,
            AvgCostPerKm = avgCostPerKm,
            VehicleSpends = vehicleSpends
        };
    }
}
