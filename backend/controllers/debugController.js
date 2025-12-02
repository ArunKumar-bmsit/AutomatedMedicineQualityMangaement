const mongoose = require('mongoose');

// GET /api/debug/ml-training-dataset/top?limit=<N>
async function getTopTrainingData(req, res) {
  try {
    const state = mongoose.connection.readyState; // 1 = connected
    if (state !== 1) {
      return res.status(500).json({
        success: false,
        message: 'Mongoose is not connected to MongoDB',
        readyState: state,
      });
    }

    const limit = Math.max(1, Math.min(parseInt(req.query.limit, 10) || 10, 100));
    const collection = mongoose.connection.db.collection('ml-training-dataset');
    const docs = await collection
      .find({}, { projection: {} })
      .sort({ _id: -1 })
      .limit(limit)
      .toArray();

    return res.json({ success: true, count: docs.length, limit, data: docs });
  } catch (err) {
    console.error('Fetching top documents failed:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch documents from ml-training-dataset',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal error',
    });
  }
}

// GET /api/debug/ml-training-dataset/check
async function checkTrainingDataset(req, res) {
  try {
    const state = mongoose.connection.readyState; // 1 = connected
    if (state !== 1) {
      return res.status(500).json({
        success: false,
        message: 'Mongoose is not connected to MongoDB',
        readyState: state,
      });
    }

    const dbName = mongoose.connection.name;
    const collection = mongoose.connection.db.collection('ml-training-dataset');
    const count = await collection.countDocuments();
    const sample = await collection.find({}).limit(1).toArray();

    return res.json({
      success: true,
      connected: true,
      db: dbName,
      collection: 'ml-training-dataset',
      count,
      sample: sample[0] || null,
    });
  } catch (err) {
    console.error('ML training dataset check failed:', err);
    return res.status(500).json({
      success: false,
      message: 'Failed to access ml-training-dataset collection',
      error: process.env.NODE_ENV === 'development' ? err.message : 'Internal error',
    });
  }
}

module.exports = {
  getTopTrainingData,
  checkTrainingDataset,
};
