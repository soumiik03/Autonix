import {
    createAgentGraph,
    resumeAgentGraph,
} from "../utils/agentGraph.js";
import chatGraph from "../utils/chatGraph.js";
import { HumanMessage } from "@langchain/core/messages";
import Agent from "../models/agent.model.js";
import { deductCredits } from "../utils/deductCredits.js";

export const chat=async (req, res)=>{
    try{
        const { messages } = req.body;
        if(!messages){
            return res.status(400).json({error:"Missing required fields"})
        }
        const conversationId = req.body.threadId || "default";
        const threadId = `${req.user._id.toString()}:${conversationId}`;
        const data=await chatGraph.invoke({
            messages:[
                new HumanMessage(messages),
            ]
        },{configurable:{thread_id:threadId},recursionLimit:5});

        const lastMessage=data.messages[data.messages.length-1].content;
        const creditResult = await deductCredits({
            userId: req.user._id,
            credits: 2,
        });
        return res.status(200).json({
            aiResponse: lastMessage,
            remainingCredits: creditResult.remainingCredits,
        });

    }catch(err){
        console.error(err);
        if (err?.status === 429 || err?.rateLimitType) {
            return res.status(429).json({
                error: "AI service rate limit reached. Please try again in a few seconds.",
            });
        }
        return res.status(500).json({error:"Internal server error"})
    }    
}

const formatResult=(result)=>{
    const lastMessage=result.messages[result.messages.length-1].content;
    return {
        aiResponse: lastMessage,
    };
}

export const agentChat=async (req, res)=>{
    try{
        const { messages,agent } = req.body;
        if(!messages){
            return res.status(400).json({error:"Missing required fields"})
        }
        const conversationId = req.body.threadId || "default";
        const existingAgent=await Agent.findOne({name:agent, userId:req.user._id})

        if(!existingAgent){
            return res.status(400).json({messages:"Agent not found"})
        }

        const threadId = `${req.user._id.toString()}:${existingAgent._id}:${conversationId}`;
        const graph=await createAgentGraph(existingAgent,req.user._id.toString())
        const result=await graph.invoke({
            messages:[
                    new HumanMessage(messages),
            ]
            },{configurable:{thread_id:threadId},recursionLimit:10
        })

        const lastMessage=result.messages[result.messages.length-1].content;
        const creditResult = await deductCredits({
            userId: req.user._id,
            credits: 10,
        });
        return res.status(200).json({ 
            aiResponse: lastMessage,
            remainingCredits: creditResult.remainingCredits,
            interrupted:Boolean(result.__interrupt__?.length),
            interrupts:(result.__interrupt__ || []).map((item) => ({
                id:item.id,
                value:item.value
            }))
        });

    }catch(err){
        console.error(err);
        if (err?.status === 429 || err?.rateLimitType) {
            return res.status(429).json({
                error: "AI service rate limit reached. Please try again in a few seconds.",
            });
        }
        return res.status(500).json({error:"Internal server error"})
    }    
}

export const approveTool=async (req,res)=>{
    try {
        const { agent,approved } = req.body;
        const userId = req.user._id;
        const existingAgent = await Agent.findOne({ name: agent, userId });
        if (!existingAgent) {
            return res.status(404).json({ message:"Agent not found" });
        }
        const conversationId = req.body.threadId || "default";
        const threadId = `${req.user._id.toString()}:${existingAgent._id}:${conversationId}`;

        const result = await resumeAgentGraph(
            existingAgent,
            threadId,
            userId,
            approved,
        );

        const creditResult = await deductCredits({
            userId,
            credits: 10,
        });

        return res.status(200).json({
            ...result,
            remainingCredits: creditResult.remainingCredits,
        });
    } catch (error) {
        return res.status(500).json({
            message:"approve tool controler failed",
        });
    }
}
