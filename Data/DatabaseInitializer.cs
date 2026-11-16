using Dapper;
using Microsoft.Data.Sqlite;

namespace SmartFuelCalculator.Data;

/// <summary>
/// SQLite veritabanı bağlantısı, tablo kurulumu ve örnek seed verilerini yönetir.
/// </summary>
public class DatabaseInitializer
{
    private readonly string _connectionString;

    public DatabaseInitializer(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? "Data Source=fueltracker.db";
    }

    public SqliteConnection CreateConnection()
    {
        var connection = new SqliteConnection(_connectionString);
        connection.Open();
        using var cmd = connection.CreateCommand();
        cmd.CommandText = "PRAGMA foreign_keys = ON;";
        cmd.ExecuteNonQuery();
        return connection;
    }

    public async Task InitializeAsync()
    {
        using var connection = CreateConnection();

        const string createVehiclesSql = """
            CREATE TABLE IF NOT EXISTS Vehicles (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                Name TEXT NOT NULL,
                FuelType TEXT NOT NULL,
                AvgConsumptionPer100Km REAL NOT NULL,
                CreatedAt TEXT NOT NULL
            );
            """;

        const string createTripsSql = """
            CREATE TABLE IF NOT EXISTS TripCalculations (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                VehicleId INTEGER NOT NULL,
                OriginAddress TEXT NOT NULL,
                DestinationAddress TEXT NOT NULL,
                DistanceKm REAL NOT NULL,
                NormalDurationText TEXT NOT NULL,
                TrafficDurationText TEXT NOT NULL,
                TrafficMultiplier REAL NOT NULL DEFAULT 1.0,
                ElevationGainMeters REAL NOT NULL DEFAULT 0,
                ElevationMultiplier REAL NOT NULL DEFAULT 1.0,
                FuelPricePerUnit REAL NOT NULL,
                ExtraCost REAL NOT NULL DEFAULT 0,
                PassengerCount INTEGER NOT NULL DEFAULT 1,
                TotalFuelConsumed REAL NOT NULL,
                TotalCost REAL NOT NULL,
                IsRoundTrip INTEGER NOT NULL DEFAULT 0,
                Notes TEXT NULL,
                CreatedAt TEXT NOT NULL,
                FOREIGN KEY (VehicleId) REFERENCES Vehicles(Id) ON DELETE CASCADE
            );
            """;

        await connection.ExecuteAsync(createVehiclesSql);
        await connection.ExecuteAsync(createTripsSql);

        var vehicleCount = await connection.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Vehicles;");
        if (vehicleCount == 0)
        {
            var now = DateTime.UtcNow.ToString("o");
            const string seedSql = """
                INSERT INTO Vehicles (Name, FuelType, AvgConsumptionPer100Km, CreatedAt)
                VALUES
                    ('2018 VW Polo 1.0 TSI', 'Benzin', 5.8, @CreatedAt),
                    ('2021 Renault Megane 1.5 dCi', 'Dizel', 4.6, @CreatedAt);
                """;
            await connection.ExecuteAsync(seedSql, new { CreatedAt = now });
        }
    }
}
