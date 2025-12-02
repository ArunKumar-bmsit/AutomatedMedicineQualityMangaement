const socketIo = require('socket.io');

/**
 * Initialize Socket.IO and set up event handlers.
 * @param {http.Server} server - Node HTTP server instance used by Express.
 * @returns {import('socket.io').Server} io - Configured Socket.IO server.
 */
function initSocket(server) {
  const io = socketIo(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // =================== FRONTEND INTEGRATION POINT ===================
  // All real-time events related to the Medicine Quality Monitoring System
  // are centralised here so that server.js remains uncluttered.
  // ==================================================================

  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    // Send welcome message
    socket.emit('connected', {
      message: 'Connected to Medicine Quality Monitoring System',
      timestamp: new Date().toISOString(),
    });

    // Handle client requesting latest data
    socket.on('requestLatestData', async () => {
      try {
        // Lazy-load to avoid circular dependencies at startup
        const SensorData = require('./models/SensorData');

        const latestData = await SensorData.find()
          .sort({ timestamp: -1 })
          .limit(10);

        socket.emit('latestData', latestData);
      } catch (error) {
        console.error('Error fetching latest data:', error);
        socket.emit('error', { message: 'Failed to fetch latest data' });
      }
    });

    // Handle client requesting alerts
    socket.on('requestAlerts', async () => {
      try {
        const SensorData = require('./models/SensorData');
        const alerts = await SensorData.getUnsafeReadings();
        socket.emit('alerts', alerts);
      } catch (error) {
        console.error('Error fetching alerts:', error);
        socket.emit('error', { message: 'Failed to fetch alerts' });
      }
    });

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
}

module.exports = initSocket;
