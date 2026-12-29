using System.Text.Json.Serialization;

namespace GamePadWireless.Core.Protocol;

[Flags]
public enum ControllerButtons : ushort
{
    None = 0,
    A = 1 << 0,
    B = 1 << 1,
    X = 1 << 2,
    Y = 1 << 3,
    LB = 1 << 4,
    RB = 1 << 5,
    Back = 1 << 6,
    Start = 1 << 7,
    Guide = 1 << 8,
    L3 = 1 << 9,
    R3 = 1 << 10,
    DPadUp = 1 << 11,
    DPadDown = 1 << 12,
    DPadLeft = 1 << 13,
    DPadRight = 1 << 14,

    ValidMask = 0x7FFF
}

public sealed record ControllerInputState
{
    public float LeftStickX { get; init; }
    public float LeftStickY { get; init; }
    public float RightStickX { get; init; }
    public float RightStickY { get; init; }
    public float LeftTrigger { get; init; }
    public float RightTrigger { get; init; }
    public ControllerButtons Buttons { get; init; }
    public uint Sequence { get; init; }
    public long TimestampMs { get; init; }

    public static ControllerInputState Neutral { get; } = new();

    public ControllerInputState Clamped() => this with
    {
        LeftStickX = Math.Clamp(float.IsFinite(LeftStickX) ? LeftStickX : 0f, -1f, 1f),
        LeftStickY = Math.Clamp(float.IsFinite(LeftStickY) ? LeftStickY : 0f, -1f, 1f),
        RightStickX = Math.Clamp(float.IsFinite(RightStickX) ? RightStickX : 0f, -1f, 1f),
        RightStickY = Math.Clamp(float.IsFinite(RightStickY) ? RightStickY : 0f, -1f, 1f),
        LeftTrigger = Math.Clamp(float.IsFinite(LeftTrigger) ? LeftTrigger : 0f, 0f, 1f),
        RightTrigger = Math.Clamp(float.IsFinite(RightTrigger) ? RightTrigger : 0f, 0f, 1f),
        Buttons = Buttons & ControllerButtons.ValidMask
    };

    public static short FloatToAxisInt16(float value)
    {
        var clamped = Math.Clamp(float.IsFinite(value) ? value : 0f, -1f, 1f);
        if (clamped >= 0f)
            return (short)Math.Round(clamped * short.MaxValue);
        return (short)Math.Round(clamped * -short.MinValue);
    }

    public static byte FloatToTriggerByte(float value)
    {
        var clamped = Math.Clamp(float.IsFinite(value) ? value : 0f, 0f, 1f);
        return (byte)Math.Round(clamped * byte.MaxValue);
    }
}

public sealed class WireMessage
{
    [JsonPropertyName("t")]
    public string Type { get; set; } = string.Empty;

    [JsonPropertyName("pin")]
    public string? Pin { get; set; }

    [JsonPropertyName("device")]
    public string? Device { get; set; }

    [JsonPropertyName("s")]
    public uint? Sequence { get; set; }

    [JsonPropertyName("ts")]
    public long? Timestamp { get; set; }

    [JsonPropertyName("lx")]
    public float? LeftX { get; set; }

    [JsonPropertyName("ly")]
    public float? LeftY { get; set; }

    [JsonPropertyName("rx")]
    public float? RightX { get; set; }

    [JsonPropertyName("ry")]
    public float? RightY { get; set; }

    [JsonPropertyName("lt")]
    public float? LeftTrigger { get; set; }

    [JsonPropertyName("rt")]
    public float? RightTrigger { get; set; }

    [JsonPropertyName("b")]
    public ushort? Buttons { get; set; }

    public ControllerInputState ToInputState() => new ControllerInputState
    {
        LeftStickX = LeftX ?? 0f,
        LeftStickY = LeftY ?? 0f,
        RightStickX = RightX ?? 0f,
        RightStickY = RightY ?? 0f,
        LeftTrigger = LeftTrigger ?? 0f,
        RightTrigger = RightTrigger ?? 0f,
        Buttons = (ControllerButtons)(Buttons ?? 0),
        Sequence = Sequence ?? 0,
        TimestampMs = Timestamp ?? 0
    }.Clamped();
}

public sealed class AuthOkResponse
{
    [JsonPropertyName("t")]
    public string Type => "auth_ok";

    [JsonPropertyName("token")]
    public string Token { get; init; } = string.Empty;

    [JsonPropertyName("serverName")]
    public string ServerName { get; init; } = string.Empty;

    [JsonPropertyName("gamepadReady")]
    public bool GamepadReady { get; init; }

    [JsonPropertyName("driver")]
    public string Driver { get; init; } = string.Empty;
}

public sealed class ErrorResponse
{
    [JsonPropertyName("t")]
    public string Type { get; init; } = "error";

    [JsonPropertyName("code")]
    public string Code { get; init; } = string.Empty;

    [JsonPropertyName("message")]
    public string Message { get; init; } = string.Empty;
}

public sealed class PongResponse
{
    [JsonPropertyName("t")]
    public string Type => "pong";

    [JsonPropertyName("ts")]
    public long ClientTimestamp { get; init; }

    [JsonPropertyName("serverTs")]
    public long ServerTimestamp { get; init; }
}
