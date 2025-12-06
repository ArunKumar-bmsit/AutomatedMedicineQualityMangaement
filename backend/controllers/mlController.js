const axios = require('axios');
const mongoose = require('mongoose');

// Helper to normalize ML service base URL
function getMlBase() {
  const raw = process.env.ML_MODEL_URL || 'http://localhost:8000';
  try {
    const u = new URL(raw);
    return u.origin; // strip any pathname like /predict
  } catch (e) {
    try {
      const u = new URL(`http://${raw}`);
      return u.origin;
    } catch {
      return 'http://localhost:8000';
    }
  }
}

// POST /api/ml/train
async function trainModel(req, res) {
  try {
    const base = getMlBase();
    const { data } = await axios.post(`${base}/train`);
    return res.json({ success: true, ...data });
  } catch (err) {
    console.error('ML train proxy error:', err.message);
    return res.status(500).json({ success: false, message: 'ML train failed', error: err.response?.data || err.message });
  }
}

// POST /api/ml/predict
async function predict(req, res) {
  try {
    const { temperature, humidity, lux, illuminance, pressure } = req.body || {};
    const payload = {
      temperature,
      humidity,
      lux: typeof lux !== 'undefined' ? lux : illuminance,
      pressure,
    };
    const base = getMlBase();
    const { data } = await axios.post(`${base}/predict`, payload);
    return res.json({ success: true, ...data });
  } catch (err) {
    console.error('ML predict proxy error:', err.message);
    return res.status(500).json({ success: false, message: 'ML predict failed', error: err.response?.data || err.message });
  }
}

module.exports = {
  trainModel,
  predict,
};
