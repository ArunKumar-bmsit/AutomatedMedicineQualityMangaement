const SensorData = require('../models/SensorData');
const axios = require('axios');
const { sendUnsafeNotificationEmail } = require('../services/emailService');

const storeSensorData = async (req, res) => {
  console.log('------------------------------------');
  console.log('[SERVER LOG] Received new request to store sensor data...');
  try {
        // The data has already been validated by the `validateSensorData` middleware.
    console.log('[SERVER LOG] Data validated successfully. Body:', req.body);

    // Create new sensor data record
    const sensorData = new SensorData({
      temperature: req.body.temperature,
      humidity: req.body.humidity,
      illuminance: req.body.illuminance,
      pressure: req.body.pressure,
      timestamp: req.body.timestamp || new Date()
    });

        // Save to database
    console.log('[SERVER LOG] Saving data to MongoDB...');
    const savedData = await sensorData.save();
    console.log(`[SERVER LOG] Data saved successfully with ID: ${savedData._id}`);

        // Emit real-time data to connected clients (for the live dashboard)
    console.log('[SERVER LOG] Emitting new data via Socket.IO to the frontend...');
    if (req.io) {
      req.io.emit('newSensorData', {
        id: savedData._id,
        temperature: savedData.temperature,
        humidity: savedData.humidity,
        illuminance: savedData.illuminance,
        pressure: savedData.pressure,
        timestamp: savedData.timestamp,
        mlAnalysis: savedData.mlAnalysis
      });
    }

        // [Lakshmana's Part - Step 2: Trigger ML Analysis]
    // Now, pass the data to the ML model for analysis.
    console.log('[SERVER LOG] Triggering ML analysis...');
    triggerMLAnalysis(savedData, req.io); // Pass the full data object and io instance

    res.status(201).json({
      success: true,
      message: 'Sensor data stored successfully',
      data: {
        id: savedData._id,
        timestamp: savedData.timestamp,
        mlAnalysis: savedData.mlAnalysis
      }
    });

  } catch (error) {
    console.error('Error storing sensor data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to store sensor data',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get latest sensor data
const getLatestSensorData = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const sensorData = await SensorData.find()
      .sort({ timestamp: -1 })
      .limit(limit);

    if (!sensorData || sensorData.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No sensor data found'
      });
    }

    res.json({
      success: true,
      data: sensorData,
      count: sensorData.length
    });

  } catch (error) {
    console.error('Error fetching sensor data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sensor data',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get all latest sensor data
const getAllSensorStatus = async (req, res) => {
  try {
    const sensorStatus = await SensorData.find().sort({ timestamp: -1 });
    res.json({
      success: true,
      data: sensorStatus,
      count: sensorStatus.length
    });
  } catch (error) {
    console.error('Error fetching sensor status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sensor status',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// Get unsafe readings (alerts)
const getUnsafeReadings = async (req, res) => {
  try {
    const unsafeReadings = await SensorData.find({
      'mlAnalysis.status': 'unsafe'
    }).sort({ timestamp: -1 });

    res.json({
      success: true,
      data: unsafeReadings,
      count: unsafeReadings.length
    });

  } catch (error) {
    console.error('Error fetching unsafe readings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unsafe readings',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// [ML MODEL PART - To be done by your friend]
// This function simulates the process of calling the ML model.
// It receives the newly saved data and is responsible for getting the 'safe'/'unsafe' status.
// =================== ML INTEGRATION POINT ===================
// Your friend should connect the ML model here. Replace the mockMLResponse
// with a real call to the ML model or service.
const triggerMLAnalysis = async (sensorData, io) => {
  console.log(`[ML LOG] Starting analysis for data ID: ${sensorData._id}`);

  // =================== FOR YOUR FRIEND (ML PART) ===================
  // HEY! Your work starts here.
  // You need to get the 'safe' or 'unsafe' status from your model.
  //
  // OPTION 1: If your model is a simple function within this project:
  //   - Call your function here, passing it `sensorData`.
  //   - Example: const analysisResult = yourLocalMLFunction(sensorData);
  //
  // OPTION 2: If your model is hosted on a separate server (e.g., a Python Flask/FastAPI server):
  //   - Use the `callMLModel` function below to make an HTTP request to it.
  //   - Example: const analysisResult = await callMLModel(sensorData);
  //
  // The `analysisResult` object should look like this:
  // { 
  //   status: 'safe' | 'unsafe',
  //   confidence: 0.95, // A number between 0 and 1
  //   riskFactors: [{ factor: 'temperature', severity: 'high' }] // Optional details
  // }
  // =================================================================

  try {
    try {
      const mlResponse = await callMLModel(sensorData);
      console.log(`[ML LOG] ML service responded with status: ${mlResponse.status}`);

      // Update DB with ML results
      console.log(`[ML LOG] Updating database record ${sensorData._id} with analysis results...`);
      const updatedData = await SensorData.findByIdAndUpdate(
        sensorData._id,
        {
          'mlAnalysis.status': mlResponse.status,
          'mlAnalysis.confidence': mlResponse.confidence,
          'mlAnalysis.processedAt': new Date(),
          'mlAnalysis.riskFactors': mlResponse.riskFactors || [],
        },
        { new: true }
      );

      console.log('[ML LOG] Database updated.');
      if (io) {
        console.log('[ML LOG] Emitting ML analysis result to frontend...');
        io.emit('mlResult', updatedData);
      }

      // Send email notification if the status is unsafe
      if (mlResponse.status === 'unsafe') {
        console.log('[EMAIL LOG] Unsafe condition detected. Sending email notification...');
        sendUnsafeNotificationEmail(sensorData);
      }
    } catch (error) {
      console.error('[ML ERROR] Error during ML analysis:', error);
    }

  } catch (error) {
    console.error('[ML ERROR] Error triggering ML analysis:', error);
  }
};

// [ML MODEL PART - To be done by your friend]
// This function is a helper to call an external ML model API.
const normalizeMlBase = () => {
  const raw = process.env.ML_MODEL_URL || 'http://localhost:8000';
  try {
    const u = new URL(raw);
    return u.origin; // strip any path
  } catch {
    try {
      return new URL(`http://${raw}`).origin;
    } catch {
      return 'http://localhost:8000';
    }
  }
};

const callMLModel = async (sensorData) => {
  // =================== FOR YOUR FRIEND (ML PART) ===================
  // If your model is hosted on another server, this is where you'll call it.
  // 1. Make sure the URL in your .env file (`ML_MODEL_URL`) is correct.
  // 2. The `axios.post` call below sends the sensor data to that URL.
  // 3. Your ML server should be listening for this request, process the data,
  //    and return a JSON response with the analysis result.
  // =================================================================
  try {
    const base = normalizeMlBase();
    console.log(`[ML LOG] Calling external ML model at: ${base}/predict`);
    const response = await axios.post(`${base}/predict`, {
      temperature: sensorData.temperature,
      humidity: sensorData.humidity,
      lux: sensorData.illuminance,
      pressure: sensorData.pressure
    });

    console.log('[ML LOG] Received response from external model.');
    return response.data; // This should be the analysisResult object

  } catch (error) {
    console.error('[ML ERROR] Error calling external ML model:', error.message);
    // Return a default error structure so the system doesn't crash
    return {
      status: 'unsafe',
      reason: 'ML model is offline or returned an error.'
    };
  }
};

module.exports = {
  storeSensorData,
  getLatestSensorData,
  getAllSensorStatus,
  getUnsafeReadings
  // Note: triggerMLAnalysis and callMLModel are internal helper functions
  // and are not called directly by the router.
};
