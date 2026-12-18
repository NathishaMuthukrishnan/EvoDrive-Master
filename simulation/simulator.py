import asyncio
import json
import time
import random
import requests
from datetime import datetime

# Server endpoints
WS_URL = "ws://localhost:8080/ws-telemetry"
REST_URL = "http://localhost:8080/api/telemetry"

class StompClient:
    """Lightweight STOMP protocol wrapper over raw websockets."""
    def __init__(self, ws):
        self.ws = ws

    async def connect(self):
        frame = "CONNECT\naccept-version:1.1,1.2\nheart-beat:10000,10000\n\n\x00"
        await self.ws.send(frame)
        response = await self.ws.recv()
        if response.startswith("CONNECTED"):
            print("STOMP Session Connected!")
            return True
        else:
            print("STOMP Connection failed:", response)
            return False

    async def send(self, destination, body):
        payload = json.dumps(body)
        frame = f"SEND\ndestination:{destination}\ncontent-type:application/json\n\n{payload}\x00"
        await self.ws.send(frame)

def generate_telemetry(profile, step, vin, battery, tyre_pressure, speed, temp):
    timestamp = datetime.utcnow().isoformat() + "Z"
    
    # Defaults
    acceleration = 0.0
    brake = 0.0
    steering = 0.0
    motor_rpm = 1000.0
    road_type = "City"
    weather = "Sunny"
    lat = 19.0760 + (step * 0.0001)
    lon = 72.8777 + (step * 0.0001)

    if profile == "ECO_CRUISE":
        # Safe, smooth cruising
        road_type = "Highway"
        weather = "Sunny"
        # Speed: Accelerate to 80 then cruise
        if speed < 80.0:
            speed += 4.0
            acceleration = 1.2
            motor_rpm = 2200.0
        else:
            speed = 80.0 + random.uniform(-1.0, 1.0)
            acceleration = random.uniform(-0.1, 0.1)
            motor_rpm = 2000.0 + random.uniform(-50, 50)
            
        battery -= 0.05  # Slow battery drain
        tyre_pressure = 32.0
        temp = 82.0 + random.uniform(-0.5, 0.5)

    elif profile == "TRACK_THRASH":
        # Aggressive, high speed, harsh braking, overheat
        road_type = "Mountain"
        weather = "Sunny"
        
        # Acceleration and speed spikes
        if step % 15 < 8:
            # Hard acceleration
            speed = min(145.0, speed + 10.0)
            acceleration = 4.8  # Triggers AGGRESSIVE_ACCEL
            motor_rpm = 4000.0 + (speed * 10.0)  # Triggers HIGH_RPM
        else:
            # Heavy braking
            speed = max(40.0, speed - 20.0)
            brake = 85.0  # Triggers HARSH_BRAKING
            acceleration = -6.0
            motor_rpm = 1500.0
            
        steering = random.uniform(-45.0, 45.0)
        temp = min(112.0, temp + 1.2)  # Triggers ENGINE_OVERHEAT
        battery -= 0.15  # Rapid drain
        tyre_pressure = 34.0 + random.uniform(-0.2, 0.2)

    elif profile == "DIAGNOSTIC_WEAR":
        # Low tire pressure, falling battery, rain, slip
        road_type = "Rough"
        weather = "Rain"
        speed = 55.0 + random.uniform(-2.0, 2.0)
        motor_rpm = 1800.0
        
        # Slow tyre leak
        tyre_pressure = max(22.0, tyre_pressure - 0.4)  # Triggers TIRE_PRESSURE_LOW
        # Battery low depletion
        battery = max(8.0, battery - 0.3)  # Triggers BATTERY_LOW
        
        # Slip event: brake on wet road
        if step % 10 == 0:
            brake = 30.0
            acceleration = -2.5
            steering = 25.0
            
        temp = 88.0 + random.uniform(-0.5, 0.5)

    # Clean bounds
    battery = max(0.0, min(100.0, battery))
    speed = max(0.0, speed)
    temp = max(50.0, temp)

    telemetry = {
        "vin": vin,
        "timestamp": timestamp,
        "speed": round(speed, 2),
        "acceleration": round(acceleration, 2),
        "brake": round(brake, 2),
        "steering": round(steering, 2),
        "batteryPercentage": round(battery, 2),
        "roadType": road_type,
        "weather": weather,
        "latitude": round(lat, 6),
        "longitude": round(lon, 6),
        "motorRpm": round(motor_rpm, 2),
        "temperature": round(temp, 2),
        "tyrePressure": round(tyre_pressure, 2)
    }
    return telemetry, battery, tyre_pressure, speed, temp

async def simulate(profile, vin):
    print(f"\nStarting simulation: Profile={profile}, VIN={vin}")
    
    # Initial state
    battery = 92.0 if profile != "DIAGNOSTIC_WEAR" else 22.0
    tyre_pressure = 32.0
    speed = 0.0
    temp = 80.0
    step = 0

    try:
        import websockets
        print(f"Connecting to WebSocket: {WS_URL} ...")
        async with websockets.connect(WS_URL) as ws:
            stomp = StompClient(ws)
            connected = await stomp.connect()
            
            if not connected:
                print("WebSocket STOMP handshake failed. Falling back to HTTP REST.")
                await run_http_simulation(profile, vin, battery, tyre_pressure, speed, temp)
                return

            while True:
                telemetry, battery, tyre_pressure, speed, temp = generate_telemetry(
                    profile, step, vin, battery, tyre_pressure, speed, temp
                )
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Streaming WS Frame: Speed={telemetry['speed']} km/h, Battery={telemetry['batteryPercentage']}%, Tyre={telemetry['tyrePressure']} PSI, Temp={telemetry['temperature']}C")
                
                await stomp.send("/app/telemetry", telemetry)
                await asyncio.sleep(1)
                step += 1
                
    except ImportError:
        print("websockets package not installed. Using HTTP REST ingestion.")
        await run_http_simulation(profile, vin, battery, tyre_pressure, speed, temp)
    except Exception as e:
        print(f"WebSocket error: {e}. Falling back to HTTP REST ingestion.")
        await run_http_simulation(profile, vin, battery, tyre_pressure, speed, temp)

async def run_http_simulation(profile, vin, battery, tyre_pressure, speed, temp):
    print(f"Starting HTTP REST simulation to {REST_URL}...")
    step = 0
    while True:
        try:
            telemetry, battery, tyre_pressure, speed, temp = generate_telemetry(
                profile, step, vin, battery, tyre_pressure, speed, temp
            )
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Posting HTTP: Speed={telemetry['speed']} km/h, Battery={telemetry['batteryPercentage']}%, Tyre={telemetry['tyrePressure']} PSI")
            
            res = requests.post(REST_URL, json=telemetry, timeout=3)
            if res.status_code != 200:
                print(f"REST Ingestion warning: HTTP {res.status_code}")
        except Exception as e:
            print(f"REST Ingestion failed: {e}")
            
        await asyncio.sleep(1)
        step += 1

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="EvoDrive Vehicle Experience Simulator")
    parser.add_argument("--profile", default="ECO_CRUISE", choices=["ECO_CRUISE", "TRACK_THRASH", "DIAGNOSTIC_WEAR"], help="Driving behavior profile")
    parser.add_argument("--vin", default="TATAEVODRIVE0001", help="Vehicle 17-character VIN")
    args = parser.parse_args()
    
    try:
        asyncio.run(simulate(args.profile, args.vin))
    except KeyboardInterrupt:
        print("\nSimulation stopped.")
