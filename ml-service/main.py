import os
import subprocess
import sys
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import numpy as np
import onnxruntime as rt

app = FastAPI(title="EvoDrive Edge ML Service", version="1.0.0")

STYLE_MODEL_PATH = "style_model.onnx"
ANOMALY_MODEL_PATH = "anomaly_model.onnx"

style_session = None
anomaly_session = None

class TelemetryPayload(BaseModel):
    speed: float
    rpm: float
    engine_temp: float
    battery_level: float
    braking_intensity: float
    throttle_position: float
    acceleration_x: float
    acceleration_y: float
    acceleration_z: float
    steering_angle: float
    gear: int

def bootstrap_models():
    """Train models if they do not exist."""
    global style_session, anomaly_session
    
    if not os.path.exists(STYLE_MODEL_PATH) or not os.path.exists(ANOMALY_MODEL_PATH):
        print("ONNX models not found. Running train_model.py to bootstrap...")
        try:
            # Execute train_model.py using current python interpreter
            subprocess.run([sys.executable, "train_model.py"], check=True)
        except Exception as e:
            print(f"Error bootstrapping models: {e}")
            return False

    try:
        style_session = rt.InferenceSession(STYLE_MODEL_PATH)
        anomaly_session = rt.InferenceSession(ANOMALY_MODEL_PATH)
        print("ONNX models loaded successfully!")
        return True
    except Exception as e:
        print(f"Failed to load ONNX sessions: {e}")
        return False

@app.on_event("startup")
def startup_event():
    bootstrap_models()

@app.post("/predict/style")
def predict_style(payload: TelemetryPayload):
    # If ONNX model session is not loaded, fall back to rule-based logic
    if style_session is None:
        return {"driving_style": fallback_style(payload), "note": "fallback_rules"}
        
    try:
        # Prepare inputs
        input_data = np.array([[
            payload.speed, payload.rpm, payload.engine_temp, payload.battery_level,
            payload.braking_intensity, payload.throttle_position, payload.acceleration_x,
            payload.acceleration_y, payload.acceleration_z, payload.steering_angle, float(payload.gear)
        ]], dtype=np.float32)
        
        # ONNX run
        input_name = style_session.get_inputs()[0].name
        label_name = style_session.get_outputs()[0].name
        pred = style_session.run([label_name], {input_name: input_data})
        
        style_idx = int(pred[0][0])
        styles = {0: "ECO", 1: "NORMAL", 2: "AGGRESSIVE"}
        return {"driving_style": styles.get(style_idx, "NORMAL")}
    except Exception as e:
        return {"driving_style": fallback_style(payload), "error": str(e)}

@app.post("/predict/anomaly")
def predict_anomaly(payload: TelemetryPayload):
    if anomaly_session is None:
        anomaly_detected, anomaly_type = fallback_anomaly(payload)
        return {"anomaly_detected": anomaly_detected, "anomaly_type": anomaly_type, "note": "fallback_rules"}
        
    try:
        # Prepare inputs
        input_data = np.array([[
            payload.speed, payload.rpm, payload.engine_temp, payload.battery_level,
            payload.braking_intensity, payload.throttle_position, payload.acceleration_x,
            payload.acceleration_y, payload.acceleration_z, payload.steering_angle, float(payload.gear)
        ]], dtype=np.float32)
        
        # ONNX run
        input_name = anomaly_session.get_inputs()[0].name
        label_name = anomaly_session.get_outputs()[0].name
        pred = anomaly_session.run([label_name], {input_name: input_data})
        
        anomaly_idx = int(pred[0][0])
        anomalies = {0: "OK", 1: "BATTERY_ANOMALY", 2: "BRAKE_SLIP", 3: "ENGINE_OVERHEAT"}
        
        anomaly_type = anomalies.get(anomaly_idx, "OK")
        anomaly_detected = bool(anomaly_idx > 0)
        
        return {"anomaly_detected": anomaly_detected, "anomaly_type": anomaly_type}
    except Exception as e:
        anomaly_detected, anomaly_type = fallback_anomaly(payload)
        return {"anomaly_detected": anomaly_detected, "anomaly_type": anomaly_type, "error": str(e)}

@app.get("/health")
def health():
    return {"status": "UP", "models_loaded": style_session is not None and anomaly_session is not None}

def fallback_style(payload: TelemetryPayload) -> str:
    if payload.throttle_position > 80 or payload.rpm > 4500 or payload.speed > 110:
        return "AGGRESSIVE"
    elif payload.throttle_position < 35 and payload.rpm < 2200 and payload.speed < 80:
        return "ECO"
    return "NORMAL"

def fallback_anomaly(payload: TelemetryPayload) -> tuple:
    if payload.battery_level < 15:
        return True, "BATTERY_ANOMALY"
    elif payload.braking_intensity > 0.8 and payload.speed > 40.0 and abs(payload.acceleration_y) > 0.4:
        return True, "BRAKE_SLIP"
    elif payload.engine_temp > 105:
        return True, "ENGINE_OVERHEAT"
    return False, "OK"
