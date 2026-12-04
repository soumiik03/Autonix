import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { Label } from "../components/ui/label";

const fieldClasses =
  "h-11 rounded-[10px] border-[#d9d9d9] px-3 shadow-none transition-colors duration-200 focus-visible:border-[#171717] focus-visible:ring-1 focus-visible:ring-[#171717]";
const textAreaClasses =
  "min-h-[132px] resize-none rounded-[10px] border-[#d9d9d9] px-3 py-3 shadow-none transition-colors duration-200 focus-visible:border-[#171717] focus-visible:ring-1 focus-visible:ring-[#171717]";

export function AgentDetailsFields({ name, instructions, knowledgeBase, onNameChange, onInstructionsChange, onKnowledgeBaseChange }) {
  return (
    <section className="border-b border-[#e5e5e5] pb-8">
      <h2 className="mb-2 text-[18px] font-medium leading-[1.38] tracking-[-0.025em]">Agent details</h2>
      <p className="mb-6 text-[14px] leading-[1.5] text-[#737373]">Give your agent enough context to make good decisions.</p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label className="text-[12px] font-normal text-[#171717]" htmlFor="agent-name">Agent name *</Label>
          <Input id="agent-name" value={name} onChange={onNameChange} placeholder="e.g. Research assistant" maxLength={60} required className={fieldClasses} />
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-[12px] font-normal text-[#171717]" htmlFor="agent-instructions">Instructions *</Label>
          <Textarea id="agent-instructions" value={instructions} onChange={onInstructionsChange} placeholder="Describe the agent's role and how it should respond..." maxLength={1500} required className={textAreaClasses} />
          <CharacterCount value={instructions} maxLength={1500} />
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-[12px] font-normal text-[#171717]" htmlFor="agent-knowledge">Knowledge base *</Label>
          <Textarea id="agent-knowledge" value={knowledgeBase} onChange={onKnowledgeBaseChange} placeholder="Add context or reference material..." maxLength={3000} required className={textAreaClasses} />
          <CharacterCount value={knowledgeBase} maxLength={3000} />
        </div>
      </div>
    </section>
  );
}

function CharacterCount({ value, maxLength }) {
  return <span className="self-end text-[12px] leading-[1.33] text-[#737373]">{value.length} / {maxLength}</span>;
}
