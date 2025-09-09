const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema({
  wallet: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet", required: true },
  type: { type: String, enum: ["CASH_IN", "CASH_OUT"], required: true },
  amount: { type: Number, required: true },
  methodId: { type: String },
  note: { type: String },
  status: { type: String, enum: ["SUCCESS", "FAILED", "PENDING"], default: "SUCCESS" },

  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Transaction", transactionSchema);
