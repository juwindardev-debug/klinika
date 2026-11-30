import { z } from "zod";
import { APPOINTMENT_STATUSES } from "@/lib/domain/appointment-status";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Nama layanan wajib diisi.").max(100),
  durationMin: z.coerce.number().int().min(5, "Minimal 5 menit.").max(480, "Maksimal 480 menit."),
  priceCents: z.coerce.number().int().min(0, "Harga tidak boleh negatif.").max(1_000_000_000),
  isActive: z.coerce.boolean().optional().default(true),
});

export const serviceUpdateSchema = serviceSchema.extend({
  id: z.string().uuid("ID tidak valid."),
});

export const patientSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .or(z.literal("")),
  email: z.string().trim().email("Email tidak valid.").optional().or(z.literal("")),
  dob: z.string().trim().regex(DATE, "Format tanggal harus YYYY-MM-DD.").optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export const patientUpdateSchema = patientSchema.extend({
  id: z.string().uuid("ID tidak valid."),
});

export const scheduleSchema = z
  .object({
    doctorId: z.string().uuid("Dokter tidak valid."),
    weekday: z.coerce.number().int().min(0).max(6),
    startTime: z.string().regex(HHMM, "Format jam HH:MM."),
    endTime: z.string().regex(HHMM, "Format jam HH:MM."),
    slotMinutes: z.coerce.number().int().min(10).max(120).default(30),
  })
  .refine((v) => v.endTime > v.startTime, {
    message: "Jam selesai harus setelah jam mulai.",
    path: ["endTime"],
  });

export const dayOffSchema = z.object({
  doctorId: z.string().uuid("Dokter tidak valid."),
  date: z.string().regex(DATE, "Format tanggal YYYY-MM-DD."),
  reason: z.string().trim().max(200).optional().or(z.literal("")),
});

export const appointmentCreateSchema = z.object({
  patientId: z.string().uuid("Pasien tidak valid."),
  doctorId: z.string().uuid("Dokter tidak valid."),
  serviceId: z.string().uuid("Layanan tidak valid."),
  date: z.string().regex(DATE, "Tanggal tidak valid."),
  time: z.string().regex(HHMM, "Jam tidak valid."),
});

export const appointmentStatusSchema = z.object({
  appointmentId: z.string().uuid(),
  status: z.enum(APPOINTMENT_STATUSES),
  cancelReason: z.string().trim().max(300).optional().or(z.literal("")),
});

export const appointmentRescheduleSchema = z.object({
  appointmentId: z.string().uuid(),
  date: z.string().regex(DATE, "Tanggal tidak valid."),
  time: z.string().regex(HHMM, "Jam tidak valid."),
});

export const noteSchema = z.object({
  appointmentId: z.string().uuid(),
  content: z.string().trim().min(1, "Catatan wajib diisi.").max(2000),
});

export type ServiceInput = z.infer<typeof serviceSchema>;
export type PatientInput = z.infer<typeof patientSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
