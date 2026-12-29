using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using GamePadWireless.Core.Gamepad;
using GamePadWireless.Core.Protocol;
using GamePadWireless.Core.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Logging;

namespace GamePadWireless.Server;

public sealed record ServerSnapshot(
    bool IsRunning,
    int Port,
    string PairingPin,
    bool ClientConnected,
    string? ConnectedDevice,
    string? ClientIp,
    double LatencyMs,
    string DriverName,
    bool GamepadConnected,
    string? GamepadDetail,
    long PacketsReceived);

public sealed class ControllerServer : IAsyncDisposable
{
    private readonly IVirtualGamepad _gamepad;
    private readonly PairingManager _pairing;
    private readonly UdpDiscoveryService _discovery;
    private readonly string? _staticFilesPath;
    private readonly SemaphoreSlim _activeClientLock = new(1, 1);

    private WebApplication? _app;
    private WebSocket? _activeSocket;
    private CancellationTokenSource? _watchdogCts;
    private Task? _watchdogTask;

    private long _lastActivityTickMs;
    private uint _lastSequence;
    private long _packetsReceived;
    private double _latencyMs;
    private string? _clientIp;

    public int Port { get; private set; }
    public bool IsRunning { get; private set; }
    public string PairingPin => _pairing.CurrentPin;

    public event Action<ServerSnapshot>? SnapshotChanged;
    public event Action<ControllerInputState>? InputReceived;
    public event Action<string>? LogMessage;

    public ControllerServer(
        IVirtualGamepad gamepad,
        int port = 8765,
        string? staticFilesPath = null,
        PairingManager? pairingManager = null)
    {
        _gamepad = gamepad;
        Port = port;
        _staticFilesPath = staticFilesPath;
        _pairing = pairingManager ?? new PairingManager();
        _discovery = new UdpDiscoveryService(port);
    }

    public async Task StartAsync(CancellationToken ct = default)
    {
        if (IsRunning) return;

        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(options =>
        {
            options.ListenAnyIP(Port);
        });

        var app = builder.Build();
        app.UseWebSockets(new WebSocketOptions
        {
            KeepAliveInterval = TimeSpan.FromSeconds(10)
        });

        if (!string.IsNullOrWhiteSpace(_staticFilesPath) && Directory.Exists(_staticFilesPath))
        {
            var provider = new PhysicalFileProvider(_staticFilesPath);
            app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = provider });
            app.UseStaticFiles(new StaticFileOptions { FileProvider = provider });
        }

        app.MapGet("/api/info", () => Results.Json(new
        {
            service = "gamepad-wireless",
            version = "1.0.0",
            serverName = Environment.MachineName,
            port = Port,
            connected = _activeSocket is { State: WebSocketState.Open },
            driver = _gamepad.DriverName,
            gamepadReady = _gamepad.IsConnected
        }));

        app.MapGet("/ws", HandleWebSocketAsync);

        _app = app;
        await app.StartAsync(ct);

        // Update actual bound port if Port == 0 was used in tests
        var serverAddresses = app.Urls;
        foreach (var addr in serverAddresses)
        {
            if (Uri.TryCreate(addr, UriKind.Absolute, out var uri) && uri.Port > 0)
            {
                Port = uri.Port;
                break;
            }
        }

        IsRunning = true;
        _discovery.Start();

        _watchdogCts = new CancellationTokenSource();
        _watchdogTask = WatchdogLoopAsync(_watchdogCts.Token);

        Log($"Server listening on port {Port} (Driver: {_gamepad.DriverName})");
        NotifySnapshot();
    }

    public string RegeneratePin()
    {
        var pin = _pairing.RegeneratePin();
        Log("Pairing PIN regenerated.");
        NotifySnapshot();
        return pin;
    }

    public async Task DisconnectClientAsync()
    {
        var socket = _activeSocket;
        if (socket is not null && socket.State == WebSocketState.Open)
        {
            try
            {
                await SendJsonAsync(socket, new ErrorResponse
                {
                    Code = "SERVER_DISCONNECT",
                    Message = "Disconnected from laptop dashboard."
                }, CancellationToken.None);
                await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Disconnected by host", CancellationToken.None);
            }
            catch
            {
                // Ignore close errors
            }
        }

        ResetControllerState();
        _pairing.ClearSession();
        _activeSocket = null;
        _clientIp = null;
        _latencyMs = 0;
        NotifySnapshot();
    }

    private async Task HandleWebSocketAsync(HttpContext context)
    {
        if (!context.WebSockets.IsWebSocketRequest)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            return;
        }

        using var ws = await context.WebSockets.AcceptWebSocketAsync();
        var remoteIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        Log($"Incoming WebSocket from {remoteIp}");

        var authenticated = false;
        var rateLimiter = new TokenBucketRateLimiter(250, 250);
        var buffer = new byte[4096];

        try
        {
            while (ws.State == WebSocketState.Open)
            {
                var result = await ws.ReceiveAsync(buffer, CancellationToken.None);
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    if (ws.State == WebSocketState.CloseReceived)
                    {
                        await ws.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "Closed", CancellationToken.None);
                    }
                    break;
                }

                if (result.MessageType != WebSocketMessageType.Text)
                    continue;

                if (!rateLimiter.TryConsume())
                {
                    await SendJsonAsync(ws, new ErrorResponse
                    {
                        Code = "RATE_LIMITED",
                        Message = "Input rate limit exceeded."
                    }, CancellationToken.None);
                    continue;
                }

                var json = Encoding.UTF8.GetString(buffer, 0, result.Count);
                WireMessage? msg;
                try
                {
                    msg = JsonSerializer.Deserialize<WireMessage>(json);
                }
                catch
                {
                    continue;
                }

                if (msg is null) continue;

                if (!authenticated)
                {
                    if (msg.Type != "auth")
                    {
                        await SendJsonAsync(ws, new ErrorResponse
                        {
                            Code = "UNAUTHORIZED",
                            Message = "Authentication required."
                        }, CancellationToken.None);
                        await ws.CloseAsync(WebSocketCloseStatus.PolicyViolation, "Unauthorized", CancellationToken.None);
                        break;
                    }

                    var pairingResult = _pairing.TryPair(msg.Pin, msg.Device);
                    if (!pairingResult.Success)
                    {
                        Log($"Failed pairing from {remoteIp}: {pairingResult.ErrorCode}");
                        await SendJsonAsync(ws, new ErrorResponse
                        {
                            Code = pairingResult.ErrorCode ?? "AUTH_FAILED",
                            Message = pairingResult.ErrorMessage ?? "Pairing failed."
                        }, CancellationToken.None);
                        continue;
                    }

                    // Replace any previous active client safely
                    await _activeClientLock.WaitAsync();
                    try
                    {
                        if (_activeSocket is not null && _activeSocket != ws && _activeSocket.State == WebSocketState.Open)
                        {
                            try
                            {
                                await _activeSocket.CloseAsync(WebSocketCloseStatus.NormalClosure, "Replaced by new session", CancellationToken.None);
                            }
                            catch { }
                        }

                        authenticated = true;
                        _activeSocket = ws;
                        _clientIp = remoteIp;
                        _lastSequence = 0;
                        _lastActivityTickMs = Environment.TickCount64;
                        if (!_gamepad.IsConnected)
                        {
                            _gamepad.Connect();
                        }
                        _gamepad.Reset();
                    }
                    finally
                    {
                        _activeClientLock.Release();
                    }

                    Log($"Phone paired: {_pairing.ConnectedDeviceName} ({remoteIp})");
                    await SendJsonAsync(ws, new AuthOkResponse
                    {
                        Token = pairingResult.Token!,
                        ServerName = Environment.MachineName,
                        GamepadReady = _gamepad.IsConnected,
                        Driver = _gamepad.DriverName
                    }, CancellationToken.None);
                    NotifySnapshot();
                    continue;
                }

                // Authenticated session message handling
                _lastActivityTickMs = Environment.TickCount64;

                switch (msg.Type)
                {
                    case "in":
                        var seq = msg.Sequence ?? 0;
                        if (seq != 0 && seq <= _lastSequence)
                        {
                            // Drop stale/out-of-order packet
                            break;
                        }
                        if (seq > 0) _lastSequence = seq;

                        var state = msg.ToInputState();
                        _gamepad.UpdateState(state);
                        Interlocked.Increment(ref _packetsReceived);
                        InputReceived?.Invoke(state);
                        break;

                    case "ping":
                        var serverTs = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                        var clientTs = msg.Timestamp ?? serverTs;
                        await SendJsonAsync(ws, new PongResponse
                        {
                            ClientTimestamp = clientTs,
                            ServerTimestamp = serverTs
                        }, CancellationToken.None);
                        break;

                    case "latency":
                        if (msg.Timestamp is > 0 and < 5000)
                        {
                            _latencyMs = msg.Timestamp.Value;
                            NotifySnapshot();
                        }
                        break;

                    case "disconnect":
                        Log($"Phone requested disconnect ({remoteIp})");
                        await ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "Client disconnect", CancellationToken.None);
                        break;
                }
            }
        }
        catch (WebSocketException)
        {
            // Normal on abrupt Wi-Fi drop
        }
        finally
        {
            if (ReferenceEquals(_activeSocket, ws))
            {
                ResetControllerState();
                _pairing.ClearSession();
                _activeSocket = null;
                _clientIp = null;
                _latencyMs = 0;
                Log($"Phone disconnected ({remoteIp}). Controller reset to neutral.");
                NotifySnapshot();
            }
        }
    }

    private async Task WatchdogLoopAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(250));
        while (await timer.WaitForNextTickAsync(ct))
        {
            if (_activeSocket is { State: WebSocketState.Open })
            {
                var elapsed = Environment.TickCount64 - Interlocked.Read(ref _lastActivityTickMs);
                if (elapsed > 1500)
                {
                    // Prevent stuck buttons/axes on silent Wi-Fi drop
                    _gamepad.Reset();
                }
            }
        }
    }

    private void ResetControllerState()
    {
        _gamepad.Reset();
        InputReceived?.Invoke(ControllerInputState.Neutral);
    }

    public ServerSnapshot GetSnapshot() => new(
        IsRunning,
        Port,
        _pairing.CurrentPin,
        _activeSocket is { State: WebSocketState.Open },
        _pairing.ConnectedDeviceName,
        _clientIp,
        _latencyMs,
        _gamepad.DriverName,
        _gamepad.IsConnected,
        _gamepad.StatusDetail,
        Interlocked.Read(ref _packetsReceived));

    private void NotifySnapshot() => SnapshotChanged?.Invoke(GetSnapshot());
    private void Log(string msg) => LogMessage?.Invoke($"[{DateTime.Now:HH:mm:ss}] {msg}");

    private static async Task SendJsonAsync<T>(WebSocket ws, T payload, CancellationToken ct)
    {
        if (ws.State != WebSocketState.Open) return;
        var json = JsonSerializer.Serialize(payload);
        var bytes = Encoding.UTF8.GetBytes(json);
        await ws.SendAsync(bytes, WebSocketMessageType.Text, true, ct);
    }

    public static IReadOnlyList<string> GetLocalIPv4Addresses()
    {
        var ips = new List<string>();
        foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (ni.OperationalStatus != OperationalStatus.Up) continue;
            if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;

            var props = ni.GetIPProperties();
            foreach (var addr in props.UnicastAddresses)
            {
                if (addr.Address.AddressFamily == AddressFamily.InterNetwork &&
                    !IPAddress.IsLoopback(addr.Address))
                {
                    ips.Add(addr.Address.ToString());
                }
            }
        }
        return ips;
    }

    public async ValueTask DisposeAsync()
    {
        IsRunning = false;
        if (_watchdogCts is not null)
        {
            await _watchdogCts.CancelAsync();
            if (_watchdogTask is not null)
            {
                try { await _watchdogTask; } catch { }
            }
            _watchdogCts.Dispose();
        }

        await DisconnectClientAsync();
        await _discovery.DisposeAsync();

        if (_app is not null)
        {
            await _app.StopAsync();
            await _app.DisposeAsync();
        }
    }
}
