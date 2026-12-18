# EvoDrive 🚗⚡

> **The Vehicle That Learns, Adapts, and Evolves**
> *"Every road makes it smarter. Every journey builds its Legacy."*

EvoDrive is a real-time AI-powered vehicle experience and legacy platform built for Tata electric vehicles. It transforms raw sensor telemetry into structured driving experiences, builds a living **AutoDNA** profile per vehicle, and preserves a permanent **Vehicle Legacy** that survives ownership changes.

---

## 🏗️ Architecture

```
┌─────────────┐     REST / WebSocket     ┌──────────────────────┐
│  Simulator  │ ────────────────────────▶│  Spring Boot Backend  │
│  (Python)   │                          │  + PostgreSQL         │
└─────────────┘                          └──────────┬───────────┘
                                                    │ REST
┌─────────────┐     WebSocket            ┌──────────▼───────────┐
│  Frontend   │ ◀────────────────────────│  FastAPI ML Service   │
│ (HTML/JS)   │                          │  (ONNX Runtime)       │
└─────────────┘                          └──────────────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- Java 21+
- Python 3.9+
- PostgreSQL 14+
- Maven 3.9+

### 1. Clone the repository
```bash
git clone https://github.com/Stark1645/Evodrive.git
cd Evodrive
```

### 2. Configure environment variables
```bash
cp .env.example .env
# Edit .env and set your DB credentials and JWT secret
```

### 3. Start PostgreSQL and create the database
```sql
CREATE DATABASE evodrive;
```

### 4. Start the Backend
```bash
cd backend
# Set environment variables (or add to your shell profile):
set DB_PASSWORD=your_db_password
set JWT_SECRET=your_base64_jwt_secret

mvn spring-boot:run
```
Backend runs at: `http://localhost:8080`
Swagger UI: `http://localhost:8080/swagger-ui.html`

### 5. Start the ML Service
```bash
cd ml-service
python -m venv venv
venv\Scripts\activate       # Windows
# source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```
ML Service runs at: `http://localhost:8000`
> 💡 ONNX models are auto-generated on first startup via `train_model.py`

### 6. Open the Frontend
Open `frontend/index.html` in your browser (no build step required).

### 7. Run a Simulation
```bash
cd simulation
pip install requests websockets
# Eco driving profile:
python simulator.py --profile ECO_CRUISE --vin TATAEVODRIVE0001

# Aggressive / stress test:
python simulator.py --profile TRACK_THRASH --vin TATAEVODRIVE0001

# Wear diagnostics:
python simulator.py --profile DIAGNOSTIC_WEAR --vin TATAEVODRIVE0001
```

---

## 🔑 Security

| Topic | Detail |
|-------|--------|
| **Authentication** | JWT Bearer tokens (Spring Security) |
| **Passwords** | BCrypt hashed — never plain text |
| **Secrets** | All secrets via environment variables — never hardcoded |
| **Config template** | `.env.example` — copy to `.env` (gitignored) |
| **CORS** | Configurable via `SecurityConfig` |

### Generating a secure JWT secret
```bash
# Linux / macOS
openssl rand -base64 32

# PowerShell (Windows)
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

---

## 📡 Core API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Register user |
| `POST` | `/api/auth/login` | Login → JWT |
| `POST` | `/api/telemetry` | Ingest telemetry |
| `GET`  | `/api/vehicles` | List vehicles |
| `POST` | `/api/vehicles` | Register vehicle |
| `GET`  | `/api/vehicles/{vin}/autodna` | Full AutoDNA profile |
| `GET`  | `/api/legacy/{vin}` | Vehicle Legacy |
| `POST` | `/api/drivers/{id}/dna` | Evaluate Driver DNA |
| `GET`  | `/api/analytics/fleet` | Fleet analytics |
| `WS`   | `ws://localhost:8080/ws-telemetry` | STOMP live stream |

---

## 🧠 Key Features

| Feature | Description |
|---------|-------------|
| **AutoDNA** | Living vehicle identity — safety score, wear index, evolution milestones |
| **Experience Engine** | 5 experience types: BRAKE_ABUSE, GRIP_LOSS, THERMAL_STRESS, BATTERY_DEGRADATION, ECO_CRUISE |
| **Driver DNA** | Behavioral clustering: Eco / Smooth / Aggressive / Mountain / Night Driver |
| **Vehicle Legacy** | Permanent terrain, battery & maintenance knowledge — survives ownership change |
| **ML Inference** | ONNX-based driving style + anomaly detection with rule-based fallback |
| **Real-time** | WebSocket STOMP streaming — live telemetry & event alerts |
| **Simulation** | Python simulator with 3 realistic driving profiles |

---

## 🗂️ Project Structure

```
evodrive/
├── backend/              # Spring Boot 3 API (Java 21)
│   └── src/main/java/com/evodrive/api/
│       ├── analytics/    # EventDetectionEngine
│       ├── experience/   # ExperienceEngine
│       ├── controller/   # REST controllers
│       ├── service/      # Business logic
│       ├── entity/       # JPA entities
│       └── security/     # JWT auth filter
├── ml-service/           # FastAPI + ONNX (Python)
│   ├── main.py           # API endpoints
│   └── train_model.py    # Model training / ONNX export
├── frontend/             # Vanilla HTML/CSS/JS dashboard
│   ├── index.html
│   ├── app.js
│   └── app.css
├── simulation/           # Telemetry simulator (Python)
│   └── simulator.py
├── database/             # DB scripts / migrations
├── .env.example          # Environment variable template
└── .gitignore
```

---

## 🧪 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Spring Boot 3.3, Java 21, Spring Security, Spring Data JPA |
| Database | PostgreSQL 14+ |
| ML | FastAPI, ONNX Runtime, scikit-learn, skl2onnx |
| Frontend | Vanilla HTML / CSS / JavaScript |
| Real-time | WebSocket (STOMP) |
| Auth | JWT (JJWT 0.12.6) |
| Docs | SpringDoc OpenAPI 3 / Swagger UI |

---

## 📄 License

This project was developed for the **TATA Hackathon 2026**.

---

*Built with ❤️ by the EvoDrive Team*
