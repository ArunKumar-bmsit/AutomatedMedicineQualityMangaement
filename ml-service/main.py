# main.py - improved, deterministic, robust ML service
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, conint, confloat
from typing import Optional, Dict, Any
import os
import joblib
import threading
import time
import tempfile
import json
import numpy as np
from pymongo import MongoClient
from datetime import datetime

# sklearn imports
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.dummy import DummyClassifier

# --- Configuration ---
MODEL_PATH = os.environ.get("MODEL_PATH", "model.pkl")
MODEL_META_PATH = os.environ.get("MODEL_META_PATH", "model_meta.json")
MONGODB_URI = os.environ.get("MONGODB_URI") or "mongodb+srv://coldchain:darshan@database.ito4mbf.mongodb.net/medicine_monitoring?retryWrites=true&w=majority"
MONGODB_DB_NAME = os.environ.get("MONGODB_DB_NAME", "medicine_monitoring")
TRAIN_COLLECTION = os.environ.get("TRAIN_COLLECTION", "ml-training-dataset")

# Determinism
RANDOM_STATE = int(os.environ.get("RANDOM_STATE", "42"))
np.random.seed(RANDOM_STATE)

app = FastAPI(title="Medicine Monitoring ML Service (improved)", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Threading lock to avoid concurrent train/predict collisions
MODEL_LOCK = threading.Lock()

# In-memory model holder
_loaded_model = None
_model_meta = {}

# --- Request / Response models ---
class PredictIn(BaseModel):
    temperature: confloat(ge=-100.0, le=200.0) = Field(..., description="Temperature (°C)")
    humidity: confloat(ge=0.0, le=100.0) = Field(..., description="Relative humidity (%)")
    lux: confloat(ge=0.0, le=1e6) = Field(..., description="Illuminance (lux)")
    pressure: confloat(ge=20000.0, le=120000.0) = Field(..., description="Atmospheric pressure (Pa)")

class PredictOut(BaseModel):
    status: str
    confidence: float
    probabilities: Dict[str, float]
    threshold_used: float

class TrainResponse(BaseModel):
    success: bool
    message: str
    samples: int
    model_path: str

# --- Helper functions ---
def get_mongo_collection():
    if not MONGODB_URI:
        raise RuntimeError("MONGODB_URI not set")
    client = MongoClient(MONGODB_URI)
    db = client[MONGODB_DB_NAME]
    return db[TRAIN_COLLECTION]

def load_training_data_from_mongo():
    col = get_mongo_collection()
    cursor = col.find({}, {"temperature": 1, "humidity": 1, "lux": 1, "pressure": 1, "STATUS": 1})
    X, y = [], []
    for doc in cursor:
        try:
            temp = doc.get("temperature")
            hum = doc.get("humidity")
            lux = doc.get("lux")
            press = doc.get("pressure")
            status = str(doc.get("STATUS", "SAFE")).strip().upper()
            label = 1 if status == "UNSAFE" else 0
            # skip if any None
            if temp is None or hum is None or lux is None or press is None:
                continue
            X.append([float(temp), float(hum), float(lux), float(press)])
            y.append(label)
        except Exception:
            # skip bad rows but continue
            continue
    if not X:
        raise RuntimeError("No valid training samples found in collection.")
    X = np.array(X, dtype=float)
    y = np.array(y, dtype=int)
    return X, y

def build_pipeline(random_state=RANDOM_STATE):
    """Return a minimal scaler + logistic-regression pipeline."""
    pipe = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=200, random_state=random_state)),
    ])
    return pipe

def save_model_atomic(model, path=MODEL_PATH, meta=None):
    # Write model atomically to avoid partial writes
    tmp_fd, tmp_path = tempfile.mkstemp(suffix=".joblib")
    os.close(tmp_fd)
    joblib.dump(model, tmp_path)
    os.replace(tmp_path, path)  # atomic replace
    if meta:
        with open(MODEL_META_PATH, "w", encoding="utf-8") as fh:
            json.dump(meta, fh)

def load_model_from_disk(path=MODEL_PATH):
    global _model_meta
    if not os.path.exists(path):
        raise RuntimeError("Model not trained. Call /train first.")
    model = joblib.load(path)
    try:
        if os.path.exists(MODEL_META_PATH):
            with open(MODEL_META_PATH, "r", encoding="utf-8") as fh:
                _model_meta = json.load(fh)
    except Exception:
        _model_meta = {}
    return model

def set_global_model(model, meta=None):
    global _loaded_model, _model_meta
    _loaded_model = model
    if meta:
        _model_meta = meta

# --- Training function ---
def train_and_persist(force=False):
    """Train a very small pipeline and save it once."""
    X, y = load_training_data_from_mongo()
    samples = len(y)

    pipe = build_pipeline()
    pipe.fit(X, y)

    save_model_atomic(pipe, MODEL_PATH)
    set_global_model(pipe)

    return {
        "success": True,
        "message": "Model trained and saved.",
        "samples": samples,
        "model_path": os.path.abspath(MODEL_PATH),
    }

# --- Startup: ensure model trained & loaded ---
@app.on_event("startup")
def _startup_load_or_train():
    """
    On application startup, attempt to load an existing model from disk.
    If not present, train once and persist the model so that subsequent
    predictions use the pre-trained model without re-training.
    """
    global _loaded_model
    with MODEL_LOCK:
        try:
            _loaded_model = load_model_from_disk()
            print(f"[ml-service] Loaded model from '{MODEL_PATH}'")
        except Exception as exc:
            print(f"[ml-service] Model not found ({exc}). Training a new model...")
            try:
                train_and_persist()
                print(f"[ml-service] Training finished and model saved to '{MODEL_PATH}'")
            except Exception as train_exc:
                print(f"[ml-service] Training failed ({train_exc}). Falling back to DummyClassifier.")
                dummy = Pipeline([
                    ("scaler", StandardScaler()),
                    ("clf", DummyClassifier(strategy="most_frequent")),
                ])
                dummy.fit([[0, 0, 0]], [0])  # trivial training
                set_global_model(dummy)
                save_model_atomic(dummy, MODEL_PATH)
                print("[ml-service] Dummy model saved.")

# --- API endpoints ---
@app.post("/train", response_model=TrainResponse)
def train_model(force: bool = Query(False, description="Set true to force retrain (default false)")):
    with MODEL_LOCK:
        try:
            result = train_and_persist(force=force)
            return result
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict", response_model=PredictOut)
def predict(inp: PredictIn, unsafe_threshold: Optional[confloat(ge=0.0, le=1.0)] = Query(0.5, description="Threshold to mark UNSAFE by probability of UNSAFE")):
    """
    Predict endpoint returns:
      - status: SAFE/UNSAFE
      - confidence: probability of predicted class
      - probabilities: dict with SAFE and UNSAFE probabilities
      - threshold_used: threshold (so clients know)
    """
    global _loaded_model
    if _loaded_model is None:
        # try to load from disk
        with MODEL_LOCK:
            try:
                _loaded_model = load_model_from_disk()
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"No model loaded: {e}")

    # Validate inputs already handled by pydantic
    X = np.array([[inp.temperature, inp.humidity, inp.lux, inp.pressure]], dtype=float)

    with MODEL_LOCK:
        try:
            proba = _loaded_model.predict_proba(X)[0]  # array [prob_class0, prob_class1]
            # Ensure we map classes to labels
            # calibrated pipeline -> last step has calibrated classifier with classes_
            # We can get classes via: _loaded_model.named_steps['clf'].classes_ but wrapped by CalibratedClassifierCV
            classes = None
            try:
                # attempt to get classes from calibrated estimator
                clf = _loaded_model.named_steps["clf"]
                classes = clf.classes_
            except Exception:
                # fallback: assume [0,1]
                classes = np.array([0, 1])

            # build prob dict mapped to label names
            prob_map = {}
            for cls_val, p in zip(classes, proba):
                label = "UNSAFE" if int(cls_val) == 1 else "SAFE"
                prob_map[label] = float(round(float(p), 6))

            unsafe_prob = float(prob_map.get("UNSAFE", 0.0))
            safe_prob = float(prob_map.get("SAFE", 0.0))

            status = "UNSAFE" if unsafe_prob >= unsafe_threshold else "SAFE"
            confidence = unsafe_prob if status == "UNSAFE" else safe_prob

            return {
                "status": status,
                "confidence": round(float(confidence), 6),
                "probabilities": prob_map,
                "threshold_used": float(unsafe_threshold),
            }
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Prediction failed: {e}")

@app.get("/model-info")
def model_info():
    if _loaded_model is None:
        try:
            model = load_model_from_disk()
            set_global_model(model)
        except Exception:
            return {"loaded": False, "message": "No model file found."}
    return {
        "loaded": True,
        "meta": _model_meta,
        "classes": getattr(_loaded_model.named_steps["clf"], "classes_", None),
    }

@app.get("/")
def root():
    return {"service": "ml-service", "status": "running", "random_state": RANDOM_STATE}
