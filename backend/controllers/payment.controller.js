import crypto from "node:crypto";
import mongoose from "mongoose";
import Payment from "../models/Payment.model.js";
import User from "../models/user.model.js";
import razorpay from "../config/razorpay.js";

const Plans = {
  pro: {
    name: "Pro",
    amount: 29900,
    credits: 500,
  },
  team: {
    name: "Team",
    amount: 79900,
    credits: 2000,
  },
};

export const createOrder = async (req, res) => {
  try {
    const userId = req.user._id;
    if (!userId) {
      return res.status(400).json({ message: "User not found" });
    }
    const { plan } = req.body;

    const selectedPlan = Plans[plan];

    if (!selectedPlan) {
      return res.status(400).json({ message: "Invalid plan selected" });
    }
    const order = await razorpay.orders.create({
      amount: selectedPlan.amount,
      currency: "INR",
      receipt: `receipt_${userId}_${Date.now()}`,
      notes: { userId, plan },
    });

    await Payment.create({
      userId,
      plan,
      credits: selectedPlan.credits,
      amount: selectedPlan.amount,
      razorpayOrderId: order.id,
      currency: "INR",
      status: "created",
    });

    return res.status(200).json({
      message: "Order created successfully",
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency,
      },
      plan: {
        name: selectedPlan.name,
        credits: selectedPlan.credits,
      },
      key_id: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const verifyPayment = async (req, res) => {
  let session;
  try {
    const userId = req.user._id;
    if (!userId) {
      return res.status(400).json({ message: "User not found" });
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(razorpay_order_id + "|" + razorpay_payment_id)
      .digest("hex");

    const receivedSignature = Buffer.from(razorpay_signature, "hex");
    const expectedSignature = Buffer.from(generatedSignature, "hex");

    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return res.status(400).json({ message: "Invalid signature" });
    }

    session = await mongoose.startSession();
    let user;
    let alreadyVerified = false;

    await session.withTransaction(async () => {
      const payment = await Payment.findOne({
        userId,
        razorpayOrderId: razorpay_order_id,
      }).session(session);

      if (!payment) {
        const error = new Error("Payment not found");
        error.statusCode = 400;
        throw error;
      }

      if (payment.status === "paid") {
        alreadyVerified = true;
        return;
      }

      user = await User.findByIdAndUpdate(
        userId,
        { $inc: { credits: payment.credits } },
        { new: true, session },
      );

      if (!user) {
        const error = new Error("User not found");
        error.statusCode = 400;
        throw error;
      }

      payment.status = "paid";
      payment.razorpayPaymentId = razorpay_payment_id;
      await payment.save({ session });
    });

    if (alreadyVerified) {
      return res.status(400).json({ message: "Payment already verified" });
    }

    return res.status(200).json({
      message: "Payment verified successfully",
      credits: user.credits,
    });
  } catch (err) {
    console.error(err);
    res.status(err.statusCode || 500).json({
      message: err.statusCode ? err.message : "Internal server error",
    });
  } finally {
    if (session) await session.endSession();
  }
};
