// Root API meta information
function getApiInfo(req, res) {
  res.json({
    message: "Team CCAD's Medicine Quality Monitoring API",
    project: 'Final Year Project - Automated Medicine Quality Monitoring using ML and IoT',
    author: 'Team CCAD',
    version: '1.0.0',
    status: 'running',
    database: 'MongoDB Atlas',
    endpoints: {
      'POST /api/sensors/data': 'Store sensor data',
      'GET /api/sensors/latest': 'Get latest sensor data',
      'GET /api/sensors/status': 'Get all sensor data',
      'GET /api/sensors/alerts': 'Get unsafe readings',
      'GET /api/sensors/health': 'Health check',
    },
  });
}

module.exports = { getApiInfo };
