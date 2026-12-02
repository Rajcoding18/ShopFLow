import test from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";

test("health endpoint reports disconnected database", async (t) => {
  const server = app.listen(0);

  t.after(() => {
    server.close();
  });

  await new Promise((resolve) => {
    server.once("listening", resolve);
  });

  const address = server.address();
  const response = await fetch(
    `http://127.0.0.1:${address.port}/api/health`
  );

  const data = await response.json();

  assert.equal(response.status, 503);
  assert.equal(data.success, false);
  assert.equal(data.database, "disconnected");
});