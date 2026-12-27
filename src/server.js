const { port } = require('./config/env');
const app = require('./app');
const connectDB = require('./config/db');
const seedAdmin = require('./scripts/seedAdmin');
const { verifyEmailConnection } = require('./services/email.service');

async function start() {
  try {
    await connectDB();
    await seedAdmin();
    await verifyEmailConnection();
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
