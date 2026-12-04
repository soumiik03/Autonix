import { useState } from "react";
import { useSelector } from "react-redux";
import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/button";
import { SiteHeader } from "../components/SiteHeader";
import { createAgent, getAllAgents } from "../features/agent";
import { AgentDetailsFields } from "./AgentDetailsFields";
import { CapabilityPicker } from "./CapabilityPicker";

function normalizeName(name) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function getAgentList(data) {
  return Array.isArray(data) ? data : data?.agents || [];
}

function hasAgentName(agentList, name) {
  const targetName = normalizeName(name);
  return agentList.some((agent) => normalizeName(agent.name || "") === targetName);
}

function validateAgent({ name, instructions, knowledgeBase, tools, agents }) {
  if (!name.trim() || !instructions.trim() || !knowledgeBase.trim()) {
    return "Complete each required field before creating your agent.";
  }
  if (!tools.length) return "Choose at least one capability for your agent.";
  if (hasAgentName(agents, name)) return "An agent with this name already exists.";
  return "";
}

export function CreateAgent() {
  const navigate = useNavigate();
  const agents = useSelector((state) => state.agent.agents);
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [knowledgeBase, setKnowledgeBase] = useState("");
  const [tools, setTools] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleTool = (toolId) => {
    setTools((currentTools) => {
      if (currentTools.includes(toolId)) return currentTools.filter((id) => id !== toolId);
      return [...currentTools, toolId];
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const validationError = validateAgent({ name, instructions, knowledgeBase, tools, agents });
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const latestAgents = getAgentList(await getAllAgents());
      if (hasAgentName(latestAgents, name)) {
        setError("An agent with this name already exists.");
        return;
      }

      await createAgent({
        name: name.trim(),
        instructions: instructions.trim(),
        knowledgeBase: knowledgeBase.trim(),
        tools,
      });
      navigate("/agents");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Your agent could not be created.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[800px] px-6 py-10 sm:px-8 sm:py-14">
        <div className="mb-12">
          <Link
            className="inline-flex items-center gap-2 text-[15px] text-[#737373] no-underline transition-colors duration-200  hover:text-black"
            to="/agents"
          >
            <ArrowLeft size={14} /> Back to agents
          </Link>

          <h1 className="mb-4 text-[32px] font-medium leading-[1.18] tracking-[-0.035em]">
            New agent
          </h1>
          <p className="text-[18px] leading-[1.33] tracking-[-0.025em] text-[#737373]">
            Set a purpose, instructions, and the tools it can use.
          </p>
        </div>
        <form
          className="rounded-[28px] border border-[#d9d9d9] bg-white p-6 shadow-none sm:p-10"
          onSubmit={handleSubmit}
        >
          <AgentDetailsFields name={name} instructions={instructions} knowledgeBase={knowledgeBase} onNameChange={(event) => setName(event.target.value)} onInstructionsChange={(event) => setInstructions(event.target.value)} onKnowledgeBaseChange={(event) => setKnowledgeBase(event.target.value)} />
          <CapabilityPicker selectedTools={tools} onToggleTool={toggleTool} error={error} />
          <div className="flex flex-col items-start justify-between gap-4 pt-6 sm:flex-row sm:items-center">
            <span className="text-[12px] leading-[1.33] text-[#737373]">
              All fields are required.
            </span>
            <Button
              type="submit"
              disabled={loading}
              className="h-11 rounded-[14px] bg-[#171717] px-6 text-[18px] font-normal leading-[1.33] tracking-[-0.025em] text-white shadow-none transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-black hover:shadow-[0_8px_20px_rgba(0,0,0,0.12)] active:translate-y-0 focus-visible:ring-2 focus-visible:ring-[#171717] focus-visible:ring-offset-2"
            >
              {loading ? (
                <>
                  <LoaderCircle size={16} className="animate-spin" />{" "}
                  Creating...
                </>
              ) : (
                <>
                  Create agent <ArrowRight size={16} />
                </>
              )}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
