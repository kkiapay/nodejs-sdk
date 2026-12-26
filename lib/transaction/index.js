const axios = require("axios");
const opts = require("../opts");
const { validateOptions } = require("../function");

/**
 * Each call returns an independent client: several merchant accounts, or sandbox and live,
 * can be used in the same process.
 */
module.exports = function (config) {
  validateOptions(config);

  const http = axios.create({
    baseURL: config.sandbox
      ? "https://api-sandbox.kkiapay.me"
      : "https://api.kkiapay.me",
    timeout: config.timeout || 30000,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": config.publickey,
      "x-secret-key": config.secretkey,
      "x-private-key": config.privatekey,
    },
  });

  // The API could not be reached: the outcome is unknown, never report it as an API answer.
  const unreachable = (error) => {
    const e = new Error("kkiapay API unreachable: " + error.message);
    e.code = error.code;
    return e;
  };

  // API errors are returned as data (existing behaviour).
  const post = (url, body) =>
    http
      .post(url, body)
      .then((response) => response.data)
      .catch((error) => {
        if (error.response) return error.response.data;
        throw unreachable(error);
      });

  return {
    verify: async (transactionId) => {
      if (typeof transactionId !== "string" || transactionId === "") {
        throw new Error("transactionId is required");
      }
      return http
        .post(opts.transactionEndpoint, { transactionId })
        .then((response) => response.data)
        .catch((error) => {
          if (!error.response) throw unreachable(error);
          const status = error.response.status;
          const e = new Error(
            status === 401 || status === 403
              ? "Invalid kkiapay API keys"
              : status === 429 || status >= 500
              ? "kkiapay API error (HTTP " + status + ")"
              : "Transaction Not Found"
          );
          e.status = status;
          e.data = error.response.data;
          throw e;
        });
    },

    refund: async (transactionId) =>
      post(opts.revertEndpoint, { transactionId }),

    setup_payout: async (options) => post(opts.payoutEndpoint, options),
  };
};
