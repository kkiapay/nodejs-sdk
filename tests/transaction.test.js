const axios = require("axios");
const kkiapay = require("..");

const keys = (n) => ({ publickey: "pub" + n, privatekey: "pri" + n, secretkey: "sec" + n });
let sent, answer;

beforeEach(() => {
  sent = [];
  answer = () => ({ status: 200, data: { status: "SUCCESS" } });
  axios.defaults.adapter = async (config) => {
    sent.push(config);
    const response = { headers: {}, config, statusText: "", ...answer(config) };
    if (response.status >= 400) {
      throw new axios.AxiosError("HTTP " + response.status, "ERR", config, null, response);
    }
    return response;
  };
});

test("verify returns the transaction", async () => {
  await expect(kkiapay(keys(1)).verify("T1")).resolves.toEqual({ status: "SUCCESS" });
  expect(JSON.parse(sent[0].data)).toEqual({ transactionId: "T1" });
});

test("two clients never share keys nor environment", async () => {
  const live = kkiapay(keys(1));
  const sandbox = kkiapay({ ...keys(2), sandbox: true });
  await live.verify("T1");
  await sandbox.verify("T2");
  expect(sent[0].headers["x-private-key"]).toBe("pri1");
  expect(sent[0].baseURL).toBe("https://api.kkiapay.me");
  expect(sent[1].headers["x-private-key"]).toBe("pri2");
  expect(sent[1].baseURL).toBe("https://api-sandbox.kkiapay.me");
});

test("verify distinguishes unknown transaction, wrong keys and server error", async () => {
  const k = kkiapay(keys(1));
  answer = () => ({ status: 404, data: {} });
  await expect(k.verify("T1")).rejects.toThrow("Transaction Not Found");
  answer = () => ({ status: 401, data: {} });
  await expect(k.verify("T1")).rejects.toThrow("Invalid kkiapay API keys");
  answer = () => ({ status: 503, data: {} });
  await expect(k.verify("T1")).rejects.toThrow("HTTP 503");
});

test("network failures are reported as such", async () => {
  const k = kkiapay(keys(1));
  answer = () => { throw new axios.AxiosError("timeout", "ECONNABORTED"); };
  await expect(k.verify("T1")).rejects.toThrow("unreachable");
  await expect(k.refund("T1")).rejects.toThrow("unreachable");
  await expect(k.setup_payout({})).rejects.toThrow("unreachable");
});

test("refund and payout still return the API error body", async () => {
  answer = () => ({ status: 400, data: { status: "TRANSACTION_NOT_ELIGIBLE" } });
  await expect(kkiapay(keys(1)).refund("T1")).resolves.toEqual({ status: "TRANSACTION_NOT_ELIGIBLE" });
});

test("verify requires a transaction id", async () => {
  await expect(kkiapay(keys(1)).verify()).rejects.toThrow("transactionId is required");
});
