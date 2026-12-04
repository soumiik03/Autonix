import { useEffect, useRef, useState } from "react";
import { ArrowUp, Bot, CalendarDays, Check, ChevronDown, CircleUserRound, Mail, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Brand } from "../components/Brand";
import { agentChat, approveTool, chat } from "../features/chat";
import { getAllAgents } from "../features/agent";
import { setAgents, setAgentsLoading, setSelectedAgent } from "../../redux/agentSlice";

function cleanResponse(text) {
  return String(text)
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`{1,3}/g, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

void cleanResponse;

function inlineMarkdown(text) {
  return text.split(/(\*\*.*?\*\*|__.*?__|`.*?`)/g).map((part, index) => {
    if (part.startsWith("**") || part.startsWith("__")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

function AssistantResponse({ text }) {
  const lines = String(text || "")
    .replace(/\r/g, "")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/\s*\|\|\s*/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !/^\|?[-\s|]+\|?$/.test(line));
  const blocks = [];
  let paragraph = [];
  let index = 0;
  const flush = () => {
    if (paragraph.length) blocks.push(<p key={`p-${index++}`}>{inlineMarkdown(paragraph.join(" "))}</p>);
    paragraph = [];
  };
  const cells = (line) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
  const separator = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { flush(); index += 1; continue; }
    if (line.startsWith("|") && index + 1 < lines.length && separator(lines[index + 1])) {
      flush();
      const headers = cells(line);
      const rows = [];
      index += 2;
      while (index < lines.length && lines[index].trim().startsWith("|")) rows.push(cells(lines[index++]));
      blocks.push(<div className="chat-table-wrap" key={`table-${index}`}><table className="chat-table"><thead><tr>{headers.map((cell) => <th key={cell}>{inlineMarkdown(cell)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{headers.map((_, cellIndex) => <td key={cellIndex}>{inlineMarkdown(row[cellIndex] || "")}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+)/);
    if (heading) { flush(); blocks.push(<h3 key={`h-${index}`}>{inlineMarkdown(heading[1])}</h3>); index += 1; continue; }
    if (/^[-*]\s+/.test(line)) { flush(); blocks.push(<p className="chat-response-list-item" key={`li-${index}`}>• {inlineMarkdown(line.replace(/^[-*]\s+/, ""))}</p>); index += 1; continue; }
    paragraph.push(line);
    index += 1;
  }
  flush();
  return <div className="chat-response">{blocks}</div>;
}

export function Chat() {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [approval, setApproval] = useState(null);
  const [approvalLoading, setApprovalLoading] = useState(false);
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const threadRef = useRef(null);
  const conversationId = useRef(crypto.randomUUID());
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { agents, selectedAgent: savedAgent, agentsLoading } = useSelector((state) => state.agent);
  const user = useSelector((state) => state.user.userData);
  const selectedAgent = agents.some((agent) => agent.name === savedAgent) ? savedAgent : "";
  const activeAgentName = selectedAgent || "Autonix";
  const suggestions = ["Plan my workday", "Create an agent", "Review an idea"];

  useEffect(() => {
    if (agents.length > 0) return;

    async function loadAgents() {
      dispatch(setAgentsLoading(true));

      try {
        const data = await getAllAgents();
        dispatch(setAgents(data));
      } catch (error) {
        console.error("Error fetching agents:", error);
      } finally {
        dispatch(setAgentsLoading(false));
      }
    }

    loadAgents();
  }, [agents.length, dispatch]);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, chatLoading]);

  async function sendMessage(message = draft) {
    const cleanMessage = message.trim();
    if (!cleanMessage || chatLoading) return;

    setMessages((current) => [...current, { role: "user", text: cleanMessage }]);
    setDraft("");

    setChatLoading(true);
    try {
      const response = selectedAgent
        ? await agentChat(cleanMessage, selectedAgent, conversationId.current)
        : { aiResponse: await chat(cleanMessage, conversationId.current) };
      setMessages((current) => [
        ...current,
        ...(response.aiResponse ? [{ role: "assistant", text: response.aiResponse }] : []),
      ]);
      if (response.interrupted && response.interrupts?.[0]?.value) {
        setApproval(response.interrupts[0].value);
      }
    } catch (error) {
      console.error("Chat request failed:", error);
      const errorMessage = error.response?.data?.error || error.message;
      setMessages((current) => [
        ...current,
        { role: "assistant", text: errorMessage || "I could not get a response. Please try again." },
      ]);
    } finally {
      setChatLoading(false);
    }
  }

  async function decideApproval(approved) {
    if (!approval || !selectedAgent || approvalLoading) return;

    setApprovalLoading(true);
    try {
      const response = await approveTool(selectedAgent, approved, `${conversationId.current}`);
      setApproval(null);
      if (response.aiResponse) {
        setMessages((current) => [...current, { role: "assistant", text: response.aiResponse }]);
      }
      if (response.interrupted && response.interrupts?.[0]?.value) {
        setApproval(response.interrupts[0].value);
      }
    } catch (error) {
      setMessages((current) => [
        ...current,
        { role: "assistant", text: error.response?.data?.message || "I could not process that approval." },
      ]);
    } finally {
      setApprovalLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function handleKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  function chooseSuggestion(suggestion) {
    setDraft(suggestion);
  }

  function chooseAgent(agentName) {
    dispatch(setSelectedAgent(agentName));
    setAgentMenuOpen(false);
  }

  function startNewConversation() {
    setMessages([]);
    setDraft("");
    setApproval(null);
    conversationId.current = crypto.randomUUID();
  }

  function createNewAgent() {
    setAgentMenuOpen(false);
    navigate("/agents/new");
  }

  return (
    <main className="chat-page">
      <header className="chat-header">
        <Link className="chat-brand" to="/" aria-label="Back to Autonix home">
          <span className="chat-brand-mark"><Brand /></span>
          <span className="chat-wordmark">AUTONIX</span>
        </Link>
          <div className="chat-header-actions">
          <Link className="chat-home-link" to="/agents">Agents</Link>
          {user?.profilePicture ? (
            <img className="chat-avatar" src={user.profilePicture} alt="" />
          ) : (
            <span className="chat-avatar" aria-label="Account">{user?.email?.slice(0, 1).toUpperCase() || "A"}</span>
          )}
        </div>
      </header>

      <section className="chat-content" aria-label="Chat with Autonix">
        {messages.length === 0 && (
          <div className="chat-intro">
            <p className="chat-kicker">Chat</p>
            <h1>What are you working on?</h1>
            <p>Start with a clear task and shape the next step.</p>
            <div className="chat-suggestions" aria-label="Suggested messages">
              {suggestions.map((suggestion) => (
                <button type="button" key={suggestion} onClick={() => chooseSuggestion(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="chat-thread" ref={threadRef}>
          {messages.map((message, index) => (
            <div className={`chat-message chat-message-${message.role}`} key={`${message.role}-${index}`}>
              <span className="chat-message-icon" aria-hidden="true">
                {message.role === "assistant" ? <Bot size={17} strokeWidth={1.8} /> : <CircleUserRound size={17} />}
              </span>
              {message.role === "assistant" ? <AssistantResponse text={message.text} /> : <p>{message.text}</p>}
            </div>
          ))}
          {chatLoading && <div className="chat-thinking" role="status" aria-label="Autonix is thinking"><span className="chat-thinking-label">Autonix is thinking</span><span /><span /><span /> </div>}
          {approval && <ApprovalCard approval={approval} loading={approvalLoading} onApprove={() => decideApproval(true)} onReject={() => decideApproval(false)} />}
        </div>

        <form className="chat-composer" onSubmit={handleSubmit}>
          <p className="chat-agent-context">
            Using <strong>{activeAgentName}</strong>
          </p>
          <textarea value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} placeholder={selectedAgent ? `Message ${selectedAgent}` : "Ask Autonix anything"} rows="2" aria-label={`Message ${activeAgentName}`} />
          <div className="chat-composer-footer">
            <div className="chat-agent-picker">
              <button className="chat-agent-trigger" type="button" onClick={() => setAgentMenuOpen((open) => !open)} aria-expanded={agentMenuOpen} aria-haspopup="listbox" disabled={agentsLoading}>
                <span>{activeAgentName}</span>
                <ChevronDown size={15} />
              </button>
              {agentMenuOpen && (
                <div className="chat-agent-menu" role="listbox" aria-label="Choose an agent">
                  <button type="button" className={!selectedAgent ? "is-selected" : ""} onClick={() => chooseAgent("")} aria-selected={!selectedAgent}>
                    <span>Autonix</span>
                    {!selectedAgent && <Check size={15} aria-hidden="true" />}
                  </button>
                  {agents.length === 0 && <span className="chat-agent-empty">No agents yet</span>}
                  {agents.map((agent) => (
                    <button type="button" className={selectedAgent === agent.name ? "is-selected" : ""} key={agent._id} onClick={() => chooseAgent(agent.name)} aria-selected={selectedAgent === agent.name}>
                      <span>{agent.name}</span>
                      {selectedAgent === agent.name && <Check size={15} aria-hidden="true" />}
                    </button>
                  ))}
                  <button type="button" className="chat-create-agent" onClick={createNewAgent}>Create new agent</button>
                </div>
              )}
            </div>
            <button className="chat-new-button" type="button" onClick={startNewConversation}><Plus size={14} /> New conversation</button>
            <button className="chat-send-button" type="submit" aria-label="Send message" disabled={!draft.trim() || chatLoading}><ArrowUp size={17} /></button>
          </div>
        </form>
      </section>
    </main>
  );
}

function ApprovalCard({ approval, loading, onApprove, onReject }) {
  let safeApproval = approval;
  if (typeof safeApproval === "string") {
    try {
      safeApproval = JSON.parse(safeApproval);
    } catch {
      safeApproval = {};
    }
  }
  const isEmail = safeApproval?.type === "email_approval";
  const details = (isEmail ? safeApproval?.email : safeApproval?.event) || {};

  return (
    <article className="approval-card" aria-label="Approval required">
      <div className="approval-card-heading">
        <span className="approval-icon" aria-hidden="true">{isEmail ? <Mail size={17} /> : <CalendarDays size={17} />}</span>
        <div>
          <p className="approval-eyebrow">Approval required</p>
          <h2>{isEmail ? "Send this email?" : "Create this event?"}</h2>
        </div>
      </div>
      <div className="approval-details">
        {isEmail ? (
          <>
            <p><span>To</span>{details.to || "Recipient unavailable"}</p>
            <p><span>Subject</span>{details.subject || "No subject"}</p>
            <p className="approval-body"><span>Message</span>{details.body || "Message unavailable"}</p>
          </>
        ) : (
          <>
            <p><span>Event</span>{details.summary || "Event details unavailable"}</p>
            <p><span>When</span>{formatEventTime(details.startDateTime, details.endDateTime)}</p>
            {details.description && <p className="approval-body"><span>Details</span>{details.description}</p>}
          </>
        )}
      </div>
      <div className="approval-actions">
        <button type="button" className="approval-reject" onClick={onReject} disabled={loading}>Reject</button>
        <button type="button" className="approval-approve" onClick={onApprove} disabled={loading}>{loading ? "Processing..." : isEmail ? "Approve and send" : "Approve and create"}</button>
      </div>
    </article>
  );
}

function formatEventTime(start, end) {
  try {
    const format = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });
    return `${format.format(new Date(start))} – ${format.format(new Date(end))}`;
  } catch {
    return `${start} – ${end}`;
  }
}
