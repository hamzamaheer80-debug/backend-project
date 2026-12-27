const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');
const seedAdmin = require('../src/scripts/seedAdmin');
const { verifyEmailConnection } = require('../src/services/email.service');

let initialization;

async function initialize() {
  if (mongoose.connection.readyState === 1) return;

  if (!initialization) {
    initialization = (async () => {
      await connectDB();
      await seedAdmin();
      await verifyEmailConnection();
    })();
  }

  try {
    await initialization;
  } finally {
    initialization = undefined;
  }
}

module.exports = async function handler(req, res) {
  try {
    await initialize();
    return app(req, res);
  } catch (err) {
    console.error('Failed to initialize API:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ success: false, message: 'Service temporarily unavailable' }));
  }
};
