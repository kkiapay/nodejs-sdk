const kkiapay = require("..");

const k = kkiapay({ publickey: "xxxxxxx", privatekey: "xxxxxxxxx", secretkey: "xxxxxxxxx", sandbox: true });

k.verify("transactionId")
  .then((transaction) => console.log(transaction))
  .catch((error) => console.error(error.message));
