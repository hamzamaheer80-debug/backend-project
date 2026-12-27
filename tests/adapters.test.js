import assert from "node:assert/strict";
import net from "node:net";
import { test } from "node:test";
import { adapters } from "../src/config/adapters.js";

test("email adapter verifies its SMTP connection", async (t) => {
  const smtpServer = net.createServer((socket) => {
    socket.write("220 test SMTP\r\n");
    socket.on("data", (data) => {
      if (/^(EHLO|HELO)/i.test(data.toString())) socket.write("250 test SMTP\r\n");
      if (/^QUIT/i.test(data.toString())) {
        socket.write("221 Bye\r\n");
        socket.end();
      }
    });
  });

  await new Promise((resolve, reject) => {
    smtpServer.once("error", reject);
    smtpServer.listen(0, "127.0.0.1", resolve);
  });
  t.after(() => new Promise((resolve) => smtpServer.close(resolve)));

  const address = smtpServer.address();
  assert.ok(address && typeof address !== "string");
  const { verifyEmail } = adapters({
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(address.port),
  });

  await verifyEmail();
});
