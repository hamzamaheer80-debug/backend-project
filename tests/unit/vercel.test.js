jest.mock('mongoose', () => ({
  connection: { readyState: 0 },
}));
jest.mock('../../src/app', () => jest.fn((req, res) => res.send('handled')));
jest.mock('../../src/config/db', () => jest.fn());
jest.mock('../../src/scripts/seedAdmin', () => jest.fn());
jest.mock('../../src/services/email.service', () => ({
  verifyEmailConnection: jest.fn(),
}));

const mongoose = require('mongoose');
const app = require('../../src/app');
const connectDB = require('../../src/config/db');
const seedAdmin = require('../../src/scripts/seedAdmin');
const { verifyEmailConnection } = require('../../src/services/email.service');
const handler = require('../../api/index');

beforeEach(() => {
  jest.clearAllMocks();
  mongoose.connection.readyState = 0;
  connectDB.mockImplementation(async () => {
    mongoose.connection.readyState = 1;
  });
});

test('initializes Vercel services before dispatching to Express', async () => {
  const req = {};
  const res = { send: jest.fn() };

  await handler(req, res);
  await handler(req, res);

  expect(connectDB).toHaveBeenCalledTimes(1);
  expect(seedAdmin).toHaveBeenCalledTimes(1);
  expect(verifyEmailConnection).toHaveBeenCalledTimes(1);
  expect(app).toHaveBeenCalledTimes(2);
  expect(app).toHaveBeenCalledWith(req, res);
});

test('returns a service error when initialization fails', async () => {
  connectDB.mockRejectedValueOnce(new Error('database unavailable'));
  const res = { setHeader: jest.fn(), end: jest.fn() };

  await handler({}, res);

  expect(res.statusCode).toBe(503);
  expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
  expect(res.end).toHaveBeenCalledWith(JSON.stringify({
    success: false,
    message: 'Service temporarily unavailable',
  }));
});
