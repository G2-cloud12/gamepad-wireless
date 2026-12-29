# GamePad Wireless — Real-Time Input Protocol (v1)

Transport: **WebSocket** (`ws://<laptop-ip>:<port>/ws`), UTF-8 JSON frames.
Default Port: `8765` (Discovery UDP probe port: `8766`).

## 1. Coordinate System & Value Ranges

- **Left & Right Analog Sticks (`lx`, `ly`, `rx`, `ry`)**:
  - `float` in `[-1.0, 1.0]`
  - X-axis: `-1.0` = full left, `0.0` = center, `+1.0` = full right
  - Y-axis: `-1.0` = full down, `0.0` = center, `+1.0` = full up (Xbox XInput convention)
  - Mapped on Windows to `Int16` (`-32768` to `32767`).
- **Triggers (`lt`, `rt`)**:
  - `float` in `[0.0, 1.0]`
  - `0.0` = released, `1.0` = fully pressed
  - Mapped on Windows to `Byte` (`0` to `255`).
- **Digital Buttons (`b`)**:
  - `uint16` bitmask (supports any simultaneous combination):

| Bit | Mask | Button |
|---|---|---|
| 0 | `1` (`0x0001`) | `A` |
| 1 | `2` (`0x0002`) | `B` |
| 2 | `4` (`0x0004`) | `X` |
| 3 | `8` (`0x0008`) | `Y` |
| 4 | `16` (`0x0010`) | `LB` (Left Bumper) |
| 5 | `32` (`0x0020`) | `RB` (Right Bumper) |
| 6 | `64` (`0x0040`) | `Back` / View |
| 7 | `128` (`0x0080`) | `Start` / Menu |
| 8 | `256` (`0x0100`) | `Guide` (Xbox Button) |
| 9 | `512` (`0x0200`) | `L3` (Left Stick Click) |
| 10 | `1024` (`0x0400`) | `R3` (Right Stick Click) |
| 11 | `2048` (`0x0800`) | `DPadUp` |
| 12 | `4096` (`0x1000`) | `DPadDown` |
| 13 | `8192` (`0x2000`) | `DPadLeft` |
| 14 | `16384` (`0x4000`) | `DPadRight` |

## 2. Message Types

### Client → Server

#### `auth` (Pairing Handshake)
```json
{
  "t": "auth",
  "pin": "482910",
  "device": "Android Chrome"
}
```

#### `in` (Controller Input State — sent only on state change or 500ms keepalive)
```json
{
  "t": "in",
  "s": 1042,
  "ts": 1735498984123,
  "lx": 0.452,
  "ly": -0.810,
  "rx": 0.0,
  "ry": 0.0,
  "lt": 0.0,
  "rt": 1.0,
  "b": 17
}
```
- `s`: Monotonically increasing `uint32` sequence number. Server ignores packets with `s <= lastSeq`.
- `ts`: Client `Date.now()` timestamp (ms) for diagnostics.

#### `ping` (Latency Measurement)
```json
{
  "t": "ping",
  "ts": 1735498984500
}
```

#### `disconnect` (Graceful Disconnect)
```json
{
  "t": "disconnect"
}
```

### Server → Client

#### `auth_ok`
```json
{
  "t": "auth_ok",
  "token": "64-hex-char-session-token",
  "serverName": "LAPTOP-WIN11",
  "gamepadReady": true,
  "driver": "ViGEmBus (Xbox 360)"
}
```

#### `auth_err`
```json
{
  "t": "auth_err",
  "code": "INVALID_PIN",
  "message": "Incorrect pairing PIN. 4 attempts remaining."
}
```

#### `pong`
```json
{
  "t": "pong",
  "ts": 1735498984500,
  "serverTs": 1735498984504
}
```

#### `error`
```json
{
  "t": "error",
  "code": "RATE_LIMITED",
  "message": "Input rate limit exceeded."
}
```
