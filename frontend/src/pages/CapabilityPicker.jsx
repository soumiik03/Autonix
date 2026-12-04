import { CalendarDays, Globe2, Mail } from "lucide-react";
import { Checkbox } from "../components/ui/checkbox";

const availableTools = [
  { id: "web_search", label: "Web search", Icon: Globe2 },
  { id: "gmail", label: "Gmail", Icon: Mail },
  { id: "google_calendar", label: "Google Calendar", Icon: CalendarDays },
];

export function CapabilityPicker({ selectedTools, onToggleTool, error }) {
  return (
    <section className="border-b border-[#e5e5e5] py-8">
      <h2 className="mb-2 text-[18px] font-medium leading-[1.38] tracking-[-0.025em]">Capabilities</h2>
      <p className="mb-6 text-[14px] leading-[1.5] text-[#737373]">Select the tools this agent can use.</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {availableTools.map(({ id, label, Icon }) => (
          <label className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-[#d9d9d9] px-4 py-4 text-[14px] font-normal text-[#171717] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#171717] hover:shadow-[0_6px_16px_rgba(0,0,0,0.08)]" htmlFor={id} key={id}>
            <Checkbox id={id} checked={selectedTools.includes(id)} onCheckedChange={() => onToggleTool(id)} />
            <Icon size={16} /> {label}
          </label>
        ))}
      </div>
      {error && <p className="mt-4 text-[14px] leading-[1.5] text-[#171717]" role="alert">{error}</p>}
    </section>
  );
}
