import { Badge } from "@/components/ui/badge";
import type { AppointmentStatus } from "@/lib/domain/appointment-status";

const TONE: Record<
  AppointmentStatus,
  "neutral" | "brand" | "success" | "warning" | "danger"
> = {
  booked: "neutral",
  confirmed: "brand",
  arrived: "warning",
  in_progress: "brand",
  completed: "success",
  cancelled: "danger",
  no_show: "danger",
};

const LABEL: Record<AppointmentStatus, string> = {
  booked: "booked",
  confirmed: "confirmed",
  arrived: "arrived",
  in_progress: "in progress",
  completed: "completed",
  cancelled: "cancelled",
  no_show: "no-show",
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge tone={TONE[status]}>{LABEL[status]}</Badge>;
}
