let transporter;
let originalSmtpEnv;

jest.doMock('nodemailer', () => ({
  createTransport: jest.fn(() => transporter),
}));
jest.doMock('../../src/utils/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

beforeEach(() => {
  jest.resetModules();
  originalSmtpEnv = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
  };
  process.env.SMTP_HOST = 'smtp.example.test';
  process.env.SMTP_USER = 'user@example.test';
  process.env.SMTP_PASS = 'test-password';
});

afterEach(() => {
  for (const [key, value] of Object.entries(originalSmtpEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('logs when the SMTP server connection is verified', async () => {
  transporter = { verify: jest.fn().mockResolvedValue(true) };
  const logger = require('../../src/utils/logger');
  const { verifyEmailConnection } = require('../../src/services/email.service');

  await expect(verifyEmailConnection()).resolves.toBe(true);
  expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('SMTP server connected'));
});

test('logs missing SMTP settings and skips verification', async () => {
  process.env.SMTP_HOST = '';
  transporter = { verify: jest.fn() };
  const logger = require('../../src/utils/logger');
  const { verifyEmailConnection } = require('../../src/services/email.service');

  await expect(verifyEmailConnection()).resolves.toBe(false);
  expect(transporter.verify).not.toHaveBeenCalled();
  expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('SMTP_HOST'));
});

test('logs SMTP verification failures without stopping startup', async () => {
  transporter = { verify: jest.fn().mockRejectedValue(new Error('connection refused')) };
  const logger = require('../../src/utils/logger');
  const { verifyEmailConnection } = require('../../src/services/email.service');

  await expect(verifyEmailConnection()).resolves.toBe(false);
  expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('connection refused'));
});
