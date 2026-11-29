import { SystemMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import { StateGraph, MessagesAnnotation } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import { getMcpTools } from "../mcp/langGraph-mcp.js";
import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import jwt from "jsonwebtoken";

const llm = new ChatGroq({
  model: "openai/gpt-oss-120b",
  temperature: 0,
  maxTokens: 1024,
  maxRetries: 2,
});

const makeAuthToken = (userId) => {
  return jwt.sign({}, process.env.MCP_AUTH_SECRET, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: "2m",
    issuer: "Autonix-backend",
    audience: "autonix-mcp",
  });
};

const client = new MongoClient(process.env.MONGODB_URI);
const checkpointer = new MongoDBSaver({ client, dbName: "langgraph" });

const findTools = (tools, names) => {
  return tools.find((tool) => names?.includes(tool.name));
};
const limitMessageContext = (message, maxChar = 4000) => {
  if (typeof message.content != "string") {
    return message;
  }
  if (message.content.length <= maxChar) {
    return message;
  }
  return {
    ...message,
    content: message.content.slice(0, maxChar) + `\n[Content Truncated]`,
  };
};

export const createAgentGraph = async (agent, userId) => {
  const mcptools = await getMcpTools();
  console.log(mcptools.map((tool) => tool.name));

  const webSerachMCPTool = findTools(mcptools, [
    "web_search",
    "autonix_web_search",
  ]);

  const sendEmailMCPTool = findTools(mcptools, [
    "send_email",
    "autonix_send_email",
  ]);

  const createEventMCPTool = findTools(mcptools, [
    "create_calender_event",
    "autonix_create_calender_event",
  ]);

  const finalTools = [];

  if (webSerachMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "web_search",
        description: `Search the web for cuurent information ,news,tutorials,documentation,and factual questions`,
        schema: z.object({
          query: z.string().describe("The Search query"),
        }),
        func: async ({ query }) => {
          try {
            const result = await webSerachMCPTool.invoke({ query });
            return JSON.stringify(result);
          } catch (error) {
            console.error("Mcp search error", error);
            return JSON.stringify({ error: "web search failed" });
          }
        },
      }),
    );
  }

  if (sendEmailMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "send_email",
        description:
          "Send an email through the authenticated user's connected Gmail account to a specified recipient after explicit user approval. Never ask for authentication tokens, API keys, passwords, or user IDs. The application will request explicit approval before sending the email.",
        schema: z.object({
          to: z.string().email().describe("recipient email address"),
          subject: z.string().trim().min(1).max(200).describe("email subject"),
          body: z.string().trim().min(1).max(2000).describe("email body"),
        }),
        func: async ({ to, subject, body }) => {
          try {
            const authToken = makeAuthToken(userId);
            const result = await sendEmailMCPTool.invoke({
              authToken,
              to,
              subject,
              body,
            });
            console.log(result);
            return result;
          } catch (error) {
            console.error("MCP search error:", error);
          }
        },
      }),
    );
  }

  if (sendEmailMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "create_calender_event",
        description:
          "Send an email through the authenticated user's connected Gmail account to a specified recipient after explicit user approval. Never ask for authentication tokens, API keys, passwords, or user IDs. The application will request explicit approval before sending the email.",
        schema: z.object({
          summary: z
            .string()
            .trim()
            .min(1)
            .max(200)
            .describe("Title of the calendar event"),
          description: z
            .string()
            .trim()
            .max(2000)
            .optional()
            .describe("Optional details about the event"),
          startDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("Event start date and time in ISO 8601 format"),
          endDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("Event end date and time in ISO 8601 format"),
          timeZone: z
            .literal("Asia/Kolkata")
            .describe("Event time zone, fixed to Asia/Kolkata"),
        }),
        func: async ({ summary,description,startDateTime,endDateTime,timeZone }) => {
          try {
            const authToken = makeAuthToken(userId);
            const result = await createEventMCPTool.invoke({
              summary,description,startDateTime,endDateTime,timeZone
            });
            console.log(result);
            return result;
          } catch (error) {
            console.error("MCP search error:", error);
          }
        },
      }),
    );
  }

  const llmWithTools = llm.bindTools(finalTools);

  const currentDateTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "long",
  }).format(new Date());

  const systemPrompt = `You are ${agent.name}. Follow these instructions: ${agent.instructions}
Use web_search for current weather, latest news, and any information that may have changed. Do not guess current information.`;
  const approvalTools = new Set([
    "set_email",
    "create_calender_event",
  ]);

  const chatNode = async (state) => {
    const recentMessages = state.messages
      .slice(-4)
      .map((message) => limitMessageContext(message));

    const response = await llmWithTools.invoke([
      new SystemMessage(systemPrompt),
      ...recentMessages,
    ]);
    return {
      messages: [response],
    };
  };

  const toolNode = new ToolNode(finalTools);

  const actionApprovalNode = () => {};

  const routeAfterChat = (state) => {
    const messages = state.messages || [];
    console.log(messages);
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage?.tool_calls?.length) {
      return "__end__";
    }
    const requiresApproval = lastMessage?.tool_calls?.some((call) => {
      return approvalTools.has(call.name);
    });
    return requiresApproval ? "actionApprovalNode" : "tools";
  };

  const routeFromChat = (state) => routeAfterChat(state);
  const routeAfterApproval = () => "tools";

  const workflow = new StateGraph(MessagesAnnotation)
    .addNode("chatNode", chatNode)
    .addNode("tools", toolNode)
    .addNode("actionApprovalNode", actionApprovalNode)
    .addEdge("__start__", "chatNode")
    .addConditionalEdges("chatNode", routeFromChat)
    .addEdge("tools", "chatNode")
    .addConditionalEdges("actionApprovalNode", routeAfterApproval);

  const chatAgentGraph = workflow.compile({ checkpointer });
  return chatAgentGraph;
};
