# GamePad Wireless — Technical Architecture

## 1. System Overview

GamePad Wireless turns an Android smartphone into a low-latency wireless Xbox 360-compatible controller for a Windows 10/11 laptop over local Wi-Fi.

```
┌──────────────────────────────────┐         Local Wi-Fi (LAN)         ┌────────────────────────────────────────┐
│      Android Phone (Browser)     │                                   │        Windows 10/11 Laptop            │
│                                  │  HTTP (Static PWA / Pairing URL)  │                                        │
│  React + TypeScript + Vite       │◄──────────────────────────────────┤  GamePadWireless Companion (.NET 8/10) │
│  - Pointer Events Multi-Touch    │                                   │  - Kestrel HTTP + WebSocket Server     │
│  - Dual 360° Analog Joysticks    │  WebSocket (ws://<ip>:8765/ws)    │  - PIN Auth, Session Token, Rate Limit │
│  - Analog Triggers & Bitmask     ├──────────────────────────────────►│  - Input Watchdog (1500ms auto-reset)  │
│  - Layout Customizer & Test Mode │  Input Frames + Ping/Pong         │  - IVirtualGamepad (ViGEmBus / Sim)    │
└──────────────────────────────────┘                                   └──────────────────┬─────────────────────┘
                                                                                          │ Kernel-mode USB emulation
                                                                                          ▼
                                                                       ┌────────────────────────────────────────┐
                                                                       │   ViGEmBus Driver (v1.22.0 WHQL)       │
                                                                       │   Virtual Xbox 360 Controller (XInput) │
                                                                       └──────────────────┬─────────────────────┘
                                                                                          │
                                                                                          ▼
                                                                       ┌────────────────────────────────────────┐
                                                                       │   PC Games / Steam / joy.cpl           │
                                                                       └────────────────────────────────────────┘
```

## 2. Virtual Gamepad Driver Evaluation

Before selecting a virtual gamepad backend, we evaluated the current Windows virtual controller ecosystem:

| Technology | Status (2026) | APIs Exposed to Games | C# / .NET Support | Notes & Decision |
|---|---|---|---|---|
| **ViGEmBus (v1.22.0)** + `Nefarius.ViGEm.Client` | Retired (Nov 2023 due to trademark), **Microsoft WHQL signed** for Win 10/11 | Native **Xbox 360 (XInput)** & DualShock 4 | Official NuGet (`Nefarius.ViGEm.Client`) | **Selected.** Zero game hooks, works out-of-the-box with all XInput/DirectInput/WGI games, `joy.cpl`, and Steam. Requires one-time ViGEmBus 1.22.0 installer on Windows. |
| **Nefarius VirtualPad** | Active (Commercial) | Xbox / DualSense | Commercial SDK | Not free or open-source; requires business licensing. |
| **VIIPER** (`usbip-win2`) | Active (GPL-3.0) | USB/IP virtual devices | C/C++ / early user-space | Newer GPL-3.0 replacement; less mature C# NuGet ecosystem. |
| **vJoy** | Legacy / Sporadic | DirectInput only | Community wrappers | No native XInput (Xbox 360) support without third-party wrappers like x360ce. |
| **Windows.Gaming.Input** | Active (OS API) | Read-only consumer API | WinRT | Cannot synthesize virtual XInput controllers from user mode. |

### Abstraction Layer (`IVirtualGamepad`)
All controller output in `GamePadWireless.Core` targets `IVirtualGamepad`. On Windows with ViGEmBus installed, `ViGEmXboxGamepad` creates a real `IXbox360Controller`. On systems without ViGEmBus (or during automated CI/Linux testing and Companion Test Mode), `SimulatedGamepad` captures and validates all reports safely without crashing.

## 3. Mixed-Content & Local Network Architecture

Browsers enforce Mixed Content blocking: an `https://` page (such as GitHub Pages) cannot open unencrypted `ws://192.168.x.x:8765` WebSockets on most mobile browsers.

To make **both** GitHub Pages and local Wi-Fi work seamlessly:
1. **Windows Companion Embedded Static Server**: The Windows Companion serves the built mobile PWA directly on `http://<laptop-lan-ip>:8765/`. Scanning the dashboard QR code opens `http://<laptop-lan-ip>:8765/?pin=XXXXXX`—no internet required, no mixed-content block, and instant connection.
2. **GitHub Pages Deployment**: Hosts the static mobile PWA at `https://<user>.github.io/gamepad-wireless/` for preview, offline layout customization, Test Mode, and guided connection (including a one-tap redirect to `http://<laptop-lan-ip>:8765/` when mixed content is detected).

## 4. Security Model

- **Local-only binding**: Binds to LAN interfaces (not exposed to public internet; Windows Firewall prompt scoped to Private/Local networks).
- **6-digit random pairing PIN**: Generated via `RandomNumberGenerator` on startup and refreshable on demand.
- **Brute-force protection**: 5 failed PIN attempts trigger a 30-second cooldown.
- **Session Token**: 256-bit random token issued on successful auth; only authenticated connections can submit controller state.
- **Input Validation & Clamping**: Axes clamped to `[-1.0, 1.0]`, triggers clamped to `[0.0, 1.0]`, button bitmask masked to valid 15-bit flags, stale sequence numbers dropped.
- **Rate Limiting**: Per-connection token bucket (250 msg/s) prevents flooding.
- **Dead-Man's Switch (Watchdog)**: If the WebSocket disconnects or no input/keepalive arrives within `1500 ms`, all virtual controller axes, triggers, and buttons are immediately reset to neutral (`0`).
