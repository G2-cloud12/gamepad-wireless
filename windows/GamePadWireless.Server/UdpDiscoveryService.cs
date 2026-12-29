using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;

namespace GamePadWireless.Server;

public sealed class UdpDiscoveryService : IAsyncDisposable
{
    public const int DefaultDiscoveryPort = 8766;
    private const string MagicRequest = "GAMEPAD_WIRELESS_DISCOVER";

    private readonly int _wsPort;
    private readonly string _serverName;
    private UdpClient? _udp;
    private CancellationTokenSource? _cts;
    private Task? _listenTask;

    public UdpDiscoveryService(int wsPort, string? serverName = null)
    {
        _wsPort = wsPort;
        _serverName = serverName ?? Environment.MachineName;
    }

    public void Start()
    {
        if (_cts is not null) return;
        _cts = new CancellationTokenSource();
        try
        {
            _udp = new UdpClient(DefaultDiscoveryPort)
            {
                EnableBroadcast = true
            };
            _listenTask = ListenLoopAsync(_cts.Token);
        }
        catch
        {
            // Non-fatal if discovery port is already in use
        }
    }

    private async Task ListenLoopAsync(CancellationToken ct)
    {
        if (_udp is null) return;
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var result = await _udp.ReceiveAsync(ct);
                var message = Encoding.UTF8.GetString(result.Buffer).Trim();
                if (string.Equals(message, MagicRequest, StringComparison.Ordinal))
                {
                    var payload = JsonSerializer.Serialize(new
                    {
                        service = "gamepad-wireless",
                        name = _serverName,
                        port = _wsPort
                    });
                    var bytes = Encoding.UTF8.GetBytes(payload);
                    await _udp.SendAsync(bytes, bytes.Length, result.RemoteEndPoint);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                // Ignore transient socket errors
            }
        }
    }

    public async ValueTask DisposeAsync()
    {
        if (_cts is null) return;
        await _cts.CancelAsync();
        _udp?.Dispose();
        if (_listenTask is not null)
        {
            try { await _listenTask; } catch { }
        }
        _cts.Dispose();
        _cts = null;
    }
}
