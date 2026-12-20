<div align="center">
  <img src="EEG_Reader/assets/logo.png" alt="EHSS Logo" width="110"/>
  <h1>EHSS: EEG Headset Simulation System</h1>
  <p><strong>Real-time EEG streaming from PC to mobile via WebSockets — Zero Cloud, Zero Latency.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Platform-Windows-blue?logo=windows" />
    <img src="https://img.shields.io/badge/Platform-Android-green?logo=android" />
    <img src="https://img.shields.io/badge/Python-3.10%2B-yellow?logo=python" />
    <img src="https://img.shields.io/badge/Expo%20SDK-54-blueviolet?logo=expo" />
    <img src="https://img.shields.io/badge/Protocol-WebSocket-orange" />
    <img src="https://img.shields.io/badge/License-MIT-lightgrey" />
  </p>

  <p>
    <a href="https://github.com/minou205/EEG-Headset-Simulation-System/releases/latest"><strong>⬇ Download App & Simulator</strong></a> ·
    <a href="#-repository-structure"><strong>📂 Folder Structure</strong></a> ·
    <a href="#-architecture"><strong>🏗 Architecture</strong></a>
  </p>
</div>

---

## Overview

**EHSS** is an integrated academic project designed to stream and visualize EEG (electroencephalogram) signals from real `.edf` files. It consists of a Python-based desktop server and a React Native mobile client that communicate over a local WiFi network.

| Component | Directory | Platform | Description |
|---|---|---|---|
| **EEG Simulator** | `/EEG_Simulator` | Windows | Loads `.edf` files, renders live waveforms, and hosts the WebSocket server |
| **EEG Reader** | `/EEG_Reader` | Android | Mobile client that scans a QR code to connect and visualize live EEG channels |

---

## Architecture

```
┌─────────────────────────────────────┐      WiFi / LAN
│          EEG Simulator (PC)         │ ─────────────────────────────┐
│                                     │      ws://192.168.x.x:8765   │
│  ┌────────────┐   ┌───────────────┐ │                              ▼
│  │ Data Layer │──▶│ Display Layer │ │              ┌───────────────────────┐
│  │            │   │  (pyqtgraph)  │ │              │    EEG Reader (Phone) │
│  │ EDF File   │   └───────────────┘ │              │                       │
│  │ MNE Parser │                     │              │  Display Layer only   │
│  │ PlaybackEng│──▶ WebSocket Server ├──────────────▶  (react-native-svg)   │
│  └────────────┘   (broadcasts ALL  │              │                       │
│                    channels always) │              │  Raw buffers in RAM   │
└─────────────────────────────────────┘              └───────────────────────┘
```

**Key Design Principle — Data / Display Decoupling:**

- The **Data Layer** (PC) always streams the full, unfiltered signal for every channel.
- The **Display Layer** (PC chart and phone chart) independently decides which channels to render — without affecting the data stream.
- Clearing channels on the phone does **not** pause the stream. The buffers keep filling in the background, so any channel can be resumed instantly.
- **Local Network Only:** No internet required; data stays private on your local router.

---

## 📥 Downloads

Pre-built binaries are attached to every [GitHub Release](https://github.com/minou205/EEG-Headset-Simulation-System/releases/latest).

| Platform | File | Notes |
|---|---|---|
| **Windows** | `EEG-Simulator.exe` | Standalone, no Python required |
| **Android** | `EEG_Reader_v1.0.apk` | Enable "Install from unknown sources" |

---

## 📂 Repository Structure

```text
EHSS/
├── EEG_Reader/                      # React Native mobile app (Expo)
│   ├── App.tsx                      # Root component + navigation
│   ├── app.json                     # Expo config (name, icon, bundle ID)
│   ├── eas.json                     # EAS Build profiles
│   ├── index.js
│   ├── package.json
│   ├── tsconfig.json
│   ├── assets/
│   │   └── logo.png
│   └── src/
│       ├── components/
│       │   ├── MultiChannelChart.tsx  # SVG waveform renderer
│       │   ├── SeekBar.tsx            # Draggable seek slider
│       │   ├── SettingsPanel.tsx      # Slide-in channel selector
│       │   └── QRScannerScreen.tsx    # Camera-based QR scanner
│       ├── hooks/
│       │   └── useEEGSession.ts       # All session state + WS logic
│       └── services/
│           └── WSManager.ts           # WebSocket client
├── EEG_Simulator/                   # Python PC application
│   ├── main_gui.py                  # PyQt5 GUI + playback controls
│   ├── websocket_server.py          # WebSocket server + PlaybackEngine
│   ├── data_handler.py              # EDF loader (MNE) + data access
│   ├── requirements.txt             # Python dependencies
│   ├── logo.png
│   └── dist/
│       └── EEG-Simulator.exe        # Pre-built Windows executable
├── EEG_Reader_v1.0.apk              # Pre-built Android APK
├── LICENSE                          # MIT License
└── README.md                        # You are here
```

---

## 🛠 Installation (Build from Source)

### Prerequisites

| Tool | Version | Link |
|---|---|---|
| Python | 3.10 + | [python.org](https://www.python.org/downloads/) |
| Node.js | 18 LTS + | [nodejs.org](https://nodejs.org/) |

---

### EEG Simulator (PC)

```bash
# 1. Clone the repository
git clone https://github.com/minou205/EEG-Headset-Simulation-System.git
cd EEG-Headset-Simulation-System/EEG_Simulator

# 2. Create a virtual environment (recommended)
python -m venv .venv
.venv\Scripts\activate          # Windows

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run
python main_gui.py
```

> **Note:** The app requires an EDF file to stream. Download a free sample from [PhysioNet](https://physionet.org/content/eegmmidb/1.0.0/).

---

### EEG Reader (Mobile)

```bash
# 1. Navigate to the mobile app directory
cd EEG-Headset-Simulation-System/EEG_Reader

# 2. Install dependencies
npm install

# 3. Start the Expo development server
npx expo start --clear
```

Then scan the QR code shown in the terminal with **Expo Go** on your phone.
Both the PC and the phone must be on the **same WiFi network**.

---

## 🚀 Usage

1. **Start EEG Simulator** on your PC — the server starts automatically on port `8765`.
2. **Load an EDF file** using the "Load EDF File" button.
3. **Press "Start Streaming"** — a QR code appears in the top-right panel.
4. **Open EEG Reader** on your phone and scan the QR code (or type the IP address).
5. The live signal appears immediately. Use the settings panel (⚙) to toggle specific EEG channels.

---

## Tech Stack

| Layer | Technology |
|---|---|
| PC GUI | PyQt5, pyqtgraph |
| EDF Parsing | MNE-Python |
| PC → Phone | WebSocket (`websockets` library) |
| Async bridge | qasync (Qt + asyncio) |
| Mobile framework | React Native (TypeScript) + Expo SDK 54 |
| Chart rendering | react-native-svg |
| Mobile build | EAS Build (Expo) |

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
  <sub>Developed for the National Institute of Technology (NIT) Graduation Thesis.</sub>
</div>
