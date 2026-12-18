import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from skl2onnx import to_onnx
import onnxruntime as rt
import os

def generate_synthetic_data(num_samples=2000):
    np.random.seed(42)
    
    # Features: [speed, rpm, engine_temp, battery_level, braking_intensity, throttle_position, accel_x, accel_y, accel_z, steering_angle, gear]
    data = []
    
    # Target 1: Driving Style (0: ECO, 1: NORMAL, 2: AGGRESSIVE)
    # Target 2: Anomaly Type (0: OK, 1: BATTERY_ANOMALY, 2: BRAKE_SLIP, 3: ENGINE_OVERHEAT)
    
    for _ in range(num_samples):
        # Base distributions
        speed = np.random.uniform(0, 160)
        rpm = np.random.uniform(800, 6000)
        engine_temp = np.random.uniform(70, 115)
        battery_level = np.random.uniform(10, 100)
        braking_intensity = np.random.uniform(0, 1.0)
        throttle_position = np.random.uniform(0, 100)
        accel_x = np.random.normal(0, 0.3)
        accel_y = np.random.normal(0, 0.3)
        accel_z = np.random.normal(9.8, 0.5) # Gravity
        steering_angle = np.random.uniform(-180, 180)
        gear = int(np.random.uniform(1, 6))
        
        # Heuristics to determine realistic driving style class
        if throttle_position > 80 or rpm > 4500 or speed > 110 or braking_intensity > 0.75:
            style = 2 # AGGRESSIVE
        elif throttle_position < 35 and rpm < 2200 and speed < 80 and braking_intensity < 0.3:
            style = 0 # ECO
        else:
            style = 1 # NORMAL
            
        # Heuristics to determine anomalous state
        anomaly = 0 # OK
        
        # Battery depletion anomaly
        if battery_level < 20 and np.random.rand() > 0.5:
            anomaly = 1 # BATTERY_ANOMALY
            
        # Brake slip anomaly (heavy brake, speed does not decrease or lateral slip)
        elif braking_intensity > 0.8 and abs(accel_y) > 0.5 and np.random.rand() > 0.4:
            anomaly = 2 # BRAKE_SLIP
            
        # Engine overheating anomaly
        elif engine_temp > 105 and rpm > 4000 and np.random.rand() > 0.4:
            anomaly = 3 # ENGINE_OVERHEAT
            
        data.append([
            speed, rpm, engine_temp, battery_level, braking_intensity, 
            throttle_position, accel_x, accel_y, accel_z, steering_angle, gear,
            style, anomaly
        ])
        
    columns = [
        "speed", "rpm", "engine_temp", "battery_level", "braking_intensity", 
        "throttle_position", "accel_x", "accel_y", "accel_z", "steering_angle", "gear",
        "style", "anomaly"
    ]
    
    df = pd.DataFrame(data, columns=columns)
    return df

def main():
    print("Generating synthetic driving telemetry data...")
    df = generate_synthetic_data()
    
    X = df.drop(columns=["style", "anomaly"]).values.astype(np.float32)
    y_style = df["style"].values.astype(np.int64)
    y_anomaly = df["anomaly"].values.astype(np.int64)
    
    print("Training driving style classifier...")
    style_clf = RandomForestClassifier(n_estimators=30, max_depth=8, random_state=42)
    style_clf.fit(X, y_style)
    
    print("Training anomaly classifier...")
    anomaly_clf = RandomForestClassifier(n_estimators=30, max_depth=8, random_state=42)
    anomaly_clf.fit(X, y_anomaly)
    
    # Save ONNX models
    # Define features input shape
    initial_type = [('float_input', [1, 11])]
    
    print("Exporting driving style classifier to ONNX...")
    style_onnx = to_onnx(style_clf, X[:1], target_opset=12)
    with open("style_model.onnx", "wb") as f:
        f.write(style_onnx.SerializeToString())
        
    print("Exporting anomaly classifier to ONNX...")
    anomaly_onnx = to_onnx(anomaly_clf, X[:1], target_opset=12)
    with open("anomaly_model.onnx", "wb") as f:
        f.write(anomaly_onnx.SerializeToString())
        
    print("Models trained and exported successfully!")

if __name__ == "__main__":
    main()
