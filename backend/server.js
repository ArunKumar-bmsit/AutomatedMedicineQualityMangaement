const express = require('express');
const http = require('http');
const initSocket = require('./socket');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const { startMlService, stopMlService } = require('./ml-service-runner');
const { initSerialListener } = require('./serial-listener');

// Import database connection
const connectDB = require('./config/database');

// Import routes
const sensorRoutes = require('./routes/sensorRoutes');
const mlRoutes = require('./routes/mlRoutes');
const debugRoutes = require('./routes/debugRoutes');
const metaRoutes = require('./routes/metaRoutes');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// Initialize Socket.IO with CORS configuration
const io = initSocket(server);


// Connect to MongoDB
connectDB();

// Middleware
app.use(helmet()); // Security headers
app.use(morgan('combined')); // Logging
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Make io accessible to routes
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
app.use('/api/sensors', sensorRoutes);
app.use('/api/ml', mlRoutes);
app.use('/api/debug', debugRoutes);
app.use('/', metaRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Handle 404 routes
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV}`);
  console.log(`🔗 API Base URL: http://localhost:${PORT}`);
  console.log(`⚡ WebSocket enabled for real-time communication`);
  // Start serial listener for Arduino data (non-blocking)
  try {
    initSerialListener({});
  } catch (e) {
    console.warn('[backend] Serial listener error:', e?.message || e);
  }
  // Start ML service alongside the backend
  try {
    await startMlService();
  } catch (e) {
    console.warn('Failed to start ML service automatically:', e?.message || e);
  }
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  stopMlService();
  server.close(() => {
    console.log('Process terminated');
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  stopMlService();
  server.close(() => {
    console.log('Process terminated');
    process.exit(0);
  });
});

module.exports = { app, server, io };
