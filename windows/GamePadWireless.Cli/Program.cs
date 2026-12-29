using GamePadWireless.Core.Gamepad;
using GamePadWireless.Server;

var port = args.Length > 0 && int.TryParse(args[0], out var p) ? p : 8765;
var wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
if (!Directory.Exists(wwwroot))
{
    var devDist = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "mobile", "dist"));
    if (Directory.Exists(devDist)) wwwroot = devDist;
}

using var gamepad = new SimulatedGamepad();
gamepad.Connect();

await using var server = new ControllerServer(gamepad, port, Directory.Exists(wwwroot) ? wwwroot : null);
server.LogMessage += Console.WriteLine;

await server.StartAsync();

var ips = ControllerServer.GetLocalIPv4Addresses();
Console.WriteLine("==================================================");
Console.WriteLine("  GamePad Wireless — Companion CLI");
Console.WriteLine("==================================================");
Console.WriteLine($"  Port:        {server.Port}");
Console.WriteLine($"  Pairing PIN: {server.PairingPin}");
Console.WriteLine($"  Driver:      {gamepad.DriverName}");
foreach (var ip in ips)
{
    Console.WriteLine($"  Phone URL:   http://{ip}:{server.Port}/?pin={server.PairingPin}");
}
Console.WriteLine("==================================================");
Console.WriteLine("Press Ctrl+C to stop.");

var exitTcs = new TaskCompletionSource();
Console.CancelKeyPress += (_, e) =>
{
    e.Cancel = true;
    exitTcs.TrySetResult();
};

await exitTcs.Task;
