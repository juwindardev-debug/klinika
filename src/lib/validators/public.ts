import { z } from "zod";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const publicBookingSchema = z.object({
  slug: z.string().trim().min(1),
  serviceId: z.string().uuid("Layanan tidak valid."),
  doctorId: z.string().uuid("Dokter tidak valid."),
  date: z.string().regex(DATE, "Tanggal tidak valid."),
  time: z.string().regex(HHMM, "Jam tidak valid."),
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  phone: z
    .string()
    .trim()
    .min(6, "Nomor telepon wajib diisi.")
    .max(30, "Nomor telepon terlalu panjang.")
    .regex(/^[0-9+\-\s()]+$/, "Nomor telepon tidak valid."),
  email: z.string().trim().email("Email tidak valid.").optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  // Honeypot: must be empty (bots fill it). Named innocuously.
  company: z.string().max(0, "Terdeteksi spam.").optional().or(z.literal("")),
});

export type PublicBookingInput = z.infer<typeof publicBookingSchema>;
