import { Circle } from "lucide-react";
import { timeLabel, type CalendarItem } from "@/lib/calendar";
import { hex } from "@/lib/colours";

export const TaskMark = ({ colour, size = 10 }: { colour: string; size?: number }) => (
  <Circle size={size} strokeWidth={3} className="shrink-0" style={{ color: hex(colour) }} role="img" aria-label="Task" />
);

export function ItemDetails({ item, day }: { item: CalendarItem; day: string }) {
  const calendar = item.kind === "external" ? item.calendar : "";
  const time = item.kind === "task" && item.start === null ? "Task" : timeLabel(item, day);
  return (
    <>
      {item.kind === "task" ? (
        <span className="mt-1">
          <TaskMark colour={item.colour} size={16} />
        </span>
      ) : (
        <span aria-hidden="true" className="mx-1.5 w-1 shrink-0 self-stretch rounded-full" style={{ background: hex(item.colour) }} />
      )}
      <span className="min-w-0">
        <span className="block break-words">{item.title}</span>
        <span className="block text-sm break-words text-muted">{[time, item.location, calendar].filter(Boolean).join(" · ")}</span>
      </span>
    </>
  );
}
