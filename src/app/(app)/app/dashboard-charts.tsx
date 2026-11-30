"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DoctorLoad, RevenuePoint, StatusSlice, TrendPoint } from "@/lib/services/analytics";

const PALETTE = {
  brand: "#1f7a75",
  accent: "#e07a5f",
  grid: "rgba(120,120,120,0.15)",
  axis: "#8a8a8a",
};

const STATUS_COLORS: Record<string, string> = {
  booked: "#94a3b8",
  confirmed: "#3b82f6",
  arrived: "#f59e0b",
  in_progress: "#1f7a75",
  completed: "#16a34a",
  cancelled: "#ef4444",
  no_show: "#b91c1c",
};

const STATUS_LABEL: Record<string, string> = {
  booked: "Booked",
  confirmed: "Confirmed",
  arrived: "Arrived",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

function shortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(d);
}

function shortMonth(ym: string): string {
  const d = new Date(`${ym}-01T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "Asia/Jakarta" }).format(d);
}

function idr(cents: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(cents / 100);
}

function shortIDR(cents: number): string {
  const v = cents / 100;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}jt`;
  if (v >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(v);
}

export function AppointmentTrendChart({ data }: { data: TrendPoint[] }) {
  const chartData = data.map((d) => ({ ...d, label: shortDate(d.date) }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="apptFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PALETTE.brand} stopOpacity={0.35} />
            <stop offset="100%" stopColor={PALETTE.brand} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={PALETTE.grid} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} interval={1} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} width={32} />
        <Tooltip
          formatter={(v: unknown) => [`${Number(v)} appointment`, ""]}
          labelFormatter={(l) => `Tanggal: ${l}`}
          contentStyle={{ borderRadius: 12, border: "1px solid #e5e7eb", fontSize: 12 }}
        />
        <Area type="monotone" dataKey="count" stroke={PALETTE.brand} strokeWidth={2} fill="url(#apptFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function StatusPieChart({ data }: { data: StatusSlice[] }) {
  const chartData = data
    .filter((d) => d.count > 0)
    .map((d) => ({ name: STATUS_LABEL[d.status] ?? d.status, value: d.count, status: d.status }));
  if (chartData.length === 0) {
    return <p className="py-10 text-center text-sm text-[var(--color-muted)]">Belum ada data.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
          {chartData.map((entry) => (
            <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? PALETTE.brand} />
          ))}
        </Pie>
        <Tooltip formatter={(v: unknown, n: unknown) => [`${Number(v)}`, String(n)]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function RevenueBarChart({ data }: { data: RevenuePoint[] }) {
  const chartData = data.map((d) => ({ ...d, label: shortMonth(d.month), idr: d.cents / 100 }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <CartesianGrid stroke={PALETTE.grid} vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={(v: number) => shortIDR(v * 100)} tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} width={48} />
        <Tooltip
          formatter={(v: unknown) => [idr(Number(v) * 100), "Pendapatan"]}
          contentStyle={{ borderRadius: 12, fontSize: 12 }}
        />
        <Bar dataKey="idr" fill={PALETTE.accent} radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TopDoctorsChart({ data }: { data: DoctorLoad[] }) {
  if (data.length === 0) {
    return <p className="py-10 text-center text-sm text-[var(--color-muted)]">Belum ada data.</p>;
  }
  const chartData = data.map((d) => ({ name: d.name, count: d.count }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke={PALETTE.grid} horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: PALETTE.axis }} tickLine={false} axisLine={false} />
        <Tooltip formatter={(v: unknown) => [`${Number(v)} appointment`, ""]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
        <Bar dataKey="count" fill={PALETTE.brand} radius={[0, 6, 6, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}
