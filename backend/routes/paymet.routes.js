import express from "express"

import protect from "../middleware/protected.js"
import { createOrder, verifyPayment } from "../controllers/payment.controller.js"

const paymentRouter=express.Router()

paymentRouter.post("/create", protect, createOrder)
paymentRouter.post("/verify",protect,verifyPayment)


export default paymentRouter
