import { SystemMessage, ToolMessage } from "@langchain/core/messages";
import { ChatGroq } from "@langchain/groq";
import {
  StateGraph,
  MessagesAnnotation,
  interrupt,
  Command,
} from "@langchain/langgraph";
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
  maxTokens: 512,
  maxRetries: 0,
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
const limitMessageContext = (message, maxChar = 2000) => {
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

const getMessageText = (message) => {
  if (typeof message?.content === "string") return message.content.trim();
  if (Array.isArray(message?.content)) {
    return message.content
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join(" ")
      .trim();
  }
  return "";
};

const getLastAssistantText = (messages = []) => {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    const messageType = message?.type || message?._getType?.();
    if (messageType === "ai" || messageType === "assistant") {
      const text = getMessageText(message);
      if (text) return text;
    }
  }
  return "The action was completed successfully.";
};

export const createAgentGraph = async (agent, userId) => {
  const mcptools = await getMcpTools();
  console.log(mcptools.map((tool) => tool.name));
  const selectedCapabilities = new Set(agent.tools || []);
  const canUse = (capability) => selectedCapabilities.has(capability);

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
  const listEmailMCPTool = findTools(mcptools, [
    "list_emails",
    "autonix_list_emails",
  ]);
  const listCalenderEventMCPTool = findTools(mcptools, [
    "list_calender_events",
    "list_calendar_events",
    "autonix_list_calender_events",
    "autonix_list_calendar_events",
  ]);

  const finalTools = [];

  if (canUse("web_search") && webSerachMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "web_search",
        description:
          "Search the web for current information, news, tutorials, documentation, and factual questions.",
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

  if (canUse("gmail") && sendEmailMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "send_email",
        description:
          "Send an email from the user's connected Gmail account.",
        schema: z.object({
          to: z.string().email().describe("recipient email address"),
          subject: z
            .string()
            .trim()
            .max(200)
            .optional()
            .default("")
            .describe("Optional email subject"),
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
            console.error("MCP send email error:", error);
            return JSON.stringify({ error: "sending email failed" });
          }
        },
      }),
    );
  }

  if (canUse("google_calendar") && createEventMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "create_calender_event",
        description:
          "Create a calendar event in the user's connected Google Calendar.",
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
        func: async ({ summary, description, startDateTime, endDateTime, timeZone }) => {
          try {
            const authToken = makeAuthToken(userId);
            const result = await createEventMCPTool.invoke({
              authToken,
              summary,
              description,
              startDateTime,
              endDateTime,
              timeZone,
            });
            console.log(result);
            return result;
          } catch (error) {
            console.error("MCP create calendar event error:", error);
            return JSON.stringify({ error: "creating calendar event failed" });
          }
        },
      }),
    );
  }

  if (canUse("gmail") && listEmailMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_emails",
        description: "List emails from the user's connected Gmail account.",
        schema: z.object({
          query: z
            .string()
            .optional()
            .default("")
            .describe("Optional Gmail search text, such as from:alice@example.com"),
          maxResults: z
            .number()
            .int()
            .min(1)
            .max(100)
            .optional()
            .default(10)
            .describe("Maximum number of emails to return"),
          pageToken: z
            .string()
            .optional()
            .describe("Token for loading the next page of emails"),
        }),
        func: async ({ query, maxResults, pageToken }) => {
          try {
            const authToken = makeAuthToken(userId);
            const result = await listEmailMCPTool.invoke({
              authToken,
              query,
              maxResults,
              pageToken,
            });
            return result;
          } catch (error) {
            console.error("MCP list emails error:", error);
            return JSON.stringify({ error: "listing emails failed" });
          }
        },
      }),
    );
  }

  if (canUse("google_calendar") && listCalenderEventMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_calendar_events",
        description: "List events from the user's connected Google Calendar.",
        schema: z.object({
          timeMin: z
            .string()
            .datetime({ offset: true })
            .optional()
            .describe("Only include events starting after this time"),
          timeMax: z
            .string()
            .datetime({ offset: true })
            .optional()
            .describe("Only include events ending before this time"),
          query: z
            .string()
            .optional()
            .describe("Optional text to search for in event details"),
          maxResults: z
            .number()
            .int()
            .min(1)
            .max(250)
            .optional()
            .default(10)
            .describe("Maximum number of events to return"),
          pageToken: z
            .string()
            .optional()
            .describe("Token for loading the next page of events"),
        }),
        func: async ({ timeMin, timeMax, query, maxResults, pageToken }) => {
          try {
            const authToken = makeAuthToken(userId);
            const result = await listCalenderEventMCPTool.invoke({
              authToken,
              timeMin,
              timeMax,
              query,
              maxResults,
              pageToken,
            });
            return result;
          } catch (error) {
            console.error("MCP list calendar events error:", error);
            return JSON.stringify({ error: "listing calendar events failed" });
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

  const enabledToolInstructions = finalTools.length
    ? `You may use only these enabled tools: ${finalTools.map((tool) => tool.name).join(", ")}. Never use or claim to use a tool that is not in this list.`
    : "No tools are enabled for this agent. Do not use tools or claim that you used one.";
  const webSearchInstructions = canUse("web_search")
    ? "Use web_search for current weather, latest news, and any information that may have changed. Do not guess current information."
    : "You do not have web search enabled, so do not claim to have current or live information.";
  const systemPrompt = `You are ${agent.name}. Follow these instructions: ${agent.instructions}
The current date and time is ${currentDateTime} in Asia/Kolkata.
${enabledToolInstructions}
When the user directly asks you to send an email or create a calendar event, call the matching enabled tool. If that capability is not enabled, clearly say it is not enabled for this agent. Email and calendar actions require user approval before they are executed. After a tool action succeeds, briefly explain what was completed. Do not greet the user again or restart the conversation.
Use Asia/Kolkata for calendar times. Convert relative dates such as "today" using the current date above.
${webSearchInstructions}`;

  const approvalTools = new Set([
    "send_email",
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

  const actionApprovalNode = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages[messages.length - 1];
    const tool_calls = lastMessage?.tool_calls || [];

    if (tool_calls.length !== 1 || !approvalTools.has(tool_calls[0].name)) {
      return {
        messages: tool_calls.map(
          (Call) =>
            new ToolMessage({
              tool_call_id: Call.id,
              content: JSON.stringify({
                success: false,
                message: "Please request one approval-protected action at a time.",
              }),
            }),
        ),
      };
    }

    const actionCall = tool_calls[0];
    const args = actionCall.args || {};

    if (actionCall.name === "send_email") {
      const { to, subject, body } = args;
      if (
        typeof to !== "string" ||
        typeof body !== "string" ||
        !to.trim() ||
        !body.trim()
      ) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message:
                  "Email actions require a recipient and message body.",
              }),
            }),
          ],
        };
      }

      const decision = interrupt({
        type: "email_approval",
        tool_call_id: actionCall.id,
        email: { to, subject, body },
        message: "Review the email details and approve or reject the action.",
      });

      if (decision?.approved !== true) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message: "Email rejected. No email was sent.",
              }),
            }),
          ],
        };
      }
    }

    if (actionCall.name === "create_calender_event") {
      const {
        summary,
        description,
        startDateTime,
        endDateTime,
        timeZone,
      } = args;
      if (
        typeof summary !== "string" ||
        typeof startDateTime !== "string" ||
        typeof endDateTime !== "string" ||
        typeof timeZone !== "string" ||
        !summary.trim() ||
        !startDateTime.trim() ||
        !endDateTime.trim() ||
        !timeZone.trim()
      ) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message:
                  "Calendar actions require a title, start date/time, end date/time, and time zone.",
              }),
            }),
          ],
        };
      }

      const decision = interrupt({
        type: "calendar_approval",
        tool_call_id: actionCall.id,
        event: {
          summary,
          description,
          startDateTime,
          endDateTime,
          timeZone,
        },
        message: "Review the calendar event details and approve or reject the action.",
      });

      if (decision?.approved !== true) {
        return {
          messages: [
            new ToolMessage({
              tool_call_id: actionCall.id,
              content: JSON.stringify({
                success: false,
                message: "Calendar event rejected. No event was created.",
              }),
            }),
          ],
        };
      }
    }

    return {};
  };

  const routeAfterChat = (state) => {
    const messages = state.messages || [];
    console.log(messages);
    const lastMessage = messages[messages.length - 1];
    if (!lastMessage?.tool_calls?.length) {
      return "__end__";
    }
    const requiresApproval = lastMessage.tool_calls.some((call) => approvalTools.has(call.name));
    return requiresApproval ? "actionApprovalNode" : "tools";
  };

  const routeFromChat = (state) => routeAfterChat(state);
  
  const routeAfterApproval = (state) => {
    const messages = state.messages || [];
    const lastMessage = messages[messages.length - 1];
    const messageType = lastMessage?.type || lastMessage?._getType?.();
    if (messageType === "tool") {
      return "chatNode";
    }
    return "tools";
  };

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


export const resumeAgentGraph = async (agent,threadId,userId,approved,) => {
  
  if (!threadId) {
    throw new Error("threadId is required.");
  }
  if (!userId) {
    throw new Error("Authenticated userId is required.");
  }
  if (typeof approved !== "boolean") {
    throw new Error("approved must be true or false.");
  }

  const graph = await createAgentGraph(agent, userId);

  const result = await graph.invoke(
    new Command({
      resume: { approved },
    }),
    {
      configurable: { thread_id: threadId },
      recursionLimit: 15,
    },
  );

  const lastToolIndex = result.messages.reduce(
    (latestIndex, message, index) => {
      const messageType = message?.type || message?._getType?.();
      return messageType === "tool" ? index : latestIndex;
    },
    -1,
  );
  const messagesAfterTool = lastToolIndex >= 0
    ? result.messages.slice(lastToolIndex + 1)
    : result.messages;
  const lastMessage = getLastAssistantText(messagesAfterTool);
  return {
    aiResponse: lastMessage,
    interrupted: Boolean(result.__interrupt__?.length),
    interrupts: (result.__interrupt__ || []).map((item) => ({
      id: item.id,
      value: item.value,
    })),
  };
};
  
