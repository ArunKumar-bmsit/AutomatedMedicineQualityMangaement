const nodemailer = require('nodemailer');
require('dotenv').config();

let lastEmailSentTimestamp = 0;

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  tls: {
    rejectUnauthorized: false
  }
});

const sendUnsafeNotificationEmail = async (sensorData) => {
  const cooldownMinutes = parseInt(process.env.EMAIL_COOLDOWN_MINUTES, 10) || 5;
  const now = Date.now();

  if (now - lastEmailSentTimestamp < cooldownMinutes * 60 * 1000) {
    console.log('Email cooldown active. Skipping notification.');
    return;
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: process.env.EMAIL_TO,
    subject: 'Unsafe Medicine Condition Detected',
    html: `
      <h1>Unsafe Medicine Condition Alert</h1>
      <p>An unsafe condition has been detected at <strong>${new Date().toLocaleString()}</strong>.</p>
      <h2>Sensor Data:</h2>
      <ul>
        <li>Temperature: ${sensorData.temperature}°C</li>
        <li>Humidity: ${sensorData.humidity}%</li>
        <li>Illuminance: ${sensorData.lux} lux</li>
      </ul>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    lastEmailSentTimestamp = now;
    console.log('Unsafe notification email sent successfully.');
  } catch (error) {
    console.error('Error sending email:', error);
  }
};

module.exports = { sendUnsafeNotificationEmail };
