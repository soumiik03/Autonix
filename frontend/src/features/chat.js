import api from "../api";

export async function chat(message, threadId) {
  const { data } = await api.post("/api/chat", {
    messages: message,
    threadId,
  });
  if (typeof data === "string") return data;
  return data?.aiResponse || data?.message || "";
}

export async function agentChat(message, agent, threadId) {
  const { data } = await api.post("/api/chat/agent", {
    messages: message,
    agent,
    threadId,
  });
  if (typeof data === "string") return { aiResponse: data };
  return data || {};
}

export async function approveTool(agent, approved, threadId) {
  const { data } = await api.post("/api/chat/agent/resume", {
    agent,
    approved,
    threadId,
  });
  return data || {};
}
