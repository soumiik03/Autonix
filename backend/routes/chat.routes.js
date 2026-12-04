import express from "express"
import { agentChat, chat } from "../controllers/chat.controller.js"
import protect from "../middleware/protected.js"
import { approveTool } from "../controllers/chat.controller.js"

const chatRouter=express.Router()

chatRouter.post("/", protect, chat)
chatRouter.post("/agent",protect,agentChat)
chatRouter.post("/agent/resume",protect,approveTool)

export default chatRouter
