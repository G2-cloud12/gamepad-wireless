using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using GamePadWireless.Core.Gamepad;
using GamePadWireless.Core.Protocol;
using GamePadWireless.Core.Security;
using GamePadWireless.Server;
using Xunit;

namespace GamePadWireless.Tests;

public class ProtocolAndSecurityTests
{
    [Fact]
    public void Clamping_And_Conversions_Respect_Xbox_Bounds()
    {
        var raw = new ControllerInputState
        {
            LeftStickX = 2.5f,
            LeftStickY = -3.0f,
            RightStickX = float.NaN,
            LeftTrigger = -0.5f,
            RightTrigger = 1.8f,
            Buttons = (ControllerButtons)0xFFFF
        }.Clamped();

        Assert.Equal(1f, raw.LeftStickX);
        Assert.Equal(-1f, raw.LeftStickY);
        Assert.Equal(0f, raw.RightStickX);
        Assert.Equal(0f, raw.LeftTrigger);
        Assert.Equal(1f, raw.RightTrigger);
        Assert.Equal(ControllerButtons.ValidMask, raw.Buttons);

        Assert.Equal(short.MaxValue, ControllerInputState.FloatToAxisInt16(1f));
        Assert.Equal(short.MinValue, ControllerInputState.FloatToAxisInt16(-1f));
        Assert.Equal(255, ControllerInputState.FloatToTriggerByte(1f));
        Assert.Equal(0, ControllerInputState.FloatToTriggerByte(0f));
    }

    [Fact]
    public void PairingManager_LocksOut_After_Five_Failed_Attempts()
    {
        var pm = new PairingManager(maxFailedAttempts: 5, lockoutDuration: TimeSpan.FromSeconds(30));
        var t0 = DateTimeOffset.UtcNow;

        for (int i = 0; i < 4; i++)
        {
            var r = pm.TryPair("000000", "Phone", t0);
            Assert.False(r.Success);
            Assert.Equal("INVALID_PIN", r.ErrorCode);
        }

        var locked = pm.TryPair("000000", "Phone", t0);
        Assert.False(locked.Success);
        Assert.Equal("LOCKED_OUT", locked.ErrorCode);

        // Even valid PIN is blocked during lockout
        var blocked = pm.TryPair(pm.CurrentPin, "Phone", t0.AddSeconds(10));
        Assert.False(blocked.Success);
        Assert.Equal("LOCKED_OUT", blocked.ErrorCode);

        // Succeeds after lockout expires
        var ok = pm.TryPair(pm.CurrentPin, "Phone", t0.AddSeconds(31));
        Assert.True(ok.Success);
        Assert.NotNull(ok.Token);
        Assert.True(pm.ValidateToken(ok.Token));
    }

    [Fact]
    public async Task WebSocket_EndToEnd_Auth_SimultaneousButtons_StaleSeq_And_Reset()
    {
        using var gamepad = new SimulatedGamepad();
        gamepad.Connect();

        await using var server = new ControllerServer(gamepad, port: 0);
        await server.StartAsync();

        using var ws = new ClientWebSocket();
        await ws.ConnectAsync(new Uri($"ws://127.0.0.1:{server.Port}/ws"), CancellationToken.None);

        // 1. Invalid PIN rejected
        await SendAsync(ws, new { t = "auth", pin = "000000", device = "TestPhone" });
        var errResp = await ReceiveAsync(ws);
        Assert.Contains("INVALID_PIN", errResp);

        // 2. Valid PIN accepted
        await SendAsync(ws, new { t = "auth", pin = server.PairingPin, device = "Pixel Test" });
        var okResp = await ReceiveAsync(ws);
        Assert.Contains("auth_ok", okResp);

        // 3. Simultaneous buttons + diagonal stick + trigger pressure
        var comboMask = (ushort)(ControllerButtons.A | ControllerButtons.X | ControllerButtons.RB | ControllerButtons.DPadUp);
        await SendAsync(ws, new
        {
            t = "in",
            s = 10,
            ts = 1000,
            lx = 0.707f,
            ly = -0.707f,
            rx = -0.5f,
            ry = 0.8f,
            lt = 0.4f,
            rt = 0.95f,
            b = comboMask
        });

        await WaitUntilAsync(() => gamepad.UpdateCount >= 1);
        Assert.Equal(0.707f, gamepad.CurrentState.LeftStickX, 2);
        Assert.Equal(-0.707f, gamepad.CurrentState.LeftStickY, 2);
        Assert.Equal(0.95f, gamepad.CurrentState.RightTrigger, 2);
        Assert.True(gamepad.CurrentState.Buttons.HasFlag(ControllerButtons.A | ControllerButtons.X | ControllerButtons.RB | ControllerButtons.DPadUp));

        // 4. Stale sequence number (s = 5 < 10) is ignored
        var countBefore = gamepad.UpdateCount;
        await SendAsync(ws, new { t = "in", s = 5, lx = 0f, ly = 0f, b = 0 });
        await Task.Delay(60);
        Assert.Equal(countBefore, gamepad.UpdateCount);

        // 5. Disconnect resets controller to neutral (no stuck buttons)
        await ws.CloseAsync(WebSocketCloseStatus.NormalClosure, "Done", CancellationToken.None);
        await WaitUntilAsync(() => gamepad.CurrentState.Buttons == ControllerButtons.None && gamepad.CurrentState.RightTrigger == 0f);
        Assert.Equal(0f, gamepad.CurrentState.LeftStickX);
        Assert.Equal(ControllerButtons.None, gamepad.CurrentState.Buttons);
    }

    private static async Task SendAsync(ClientWebSocket ws, object payload)
    {
        var bytes = Encoding.UTF8.GetBytes(JsonSerializer.Serialize(payload));
        await ws.SendAsync(bytes, WebSocketMessageType.Text, true, CancellationToken.None);
    }

    private static async Task<string> ReceiveAsync(ClientWebSocket ws)
    {
        var buf = new byte[4096];
        var res = await ws.ReceiveAsync(buf, CancellationToken.None);
        return Encoding.UTF8.GetString(buf, 0, res.Count);
    }

    private static async Task WaitUntilAsync(Func<bool> predicate, int timeoutMs = 2000)
    {
        var start = Environment.TickCount64;
        while (!predicate())
        {
            if (Environment.TickCount64 - start > timeoutMs)
                throw new TimeoutException("Condition not met within timeout.");
            await Task.Delay(15);
        }
    }
}
