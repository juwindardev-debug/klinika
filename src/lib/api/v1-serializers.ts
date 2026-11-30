/** Plain JSON shapes for the public REST API (stable, documented contract). */
import type { AppointmentRow } from "@/lib/services/appointments";
import type { PatientRow } from "@/lib/services/patients";
import type { ServiceRow } from "@/lib/services/catalog";

export function serializeAppointment(a: AppointmentRow) {
  return {
    id: a.id,
    status: a.status,
    startAt: a.startAt.toISOString(),
    endAt: a.endAt.toISOString(),
    source: a.source,
    patient: { id: a.patientId, name: a.patientName },
    doctor: { id: a.doctorId, name: a.doctorName },
    service: { id: a.serviceId, name: a.serviceName },
  };
}

export function serializePatient(p: PatientRow) {
  return {
    id: p.id,
    fullName: p.fullName,
    phone: p.phone,
    email: p.email,
    dob: p.dob,
    createdAt: p.createdAt.toISOString(),
  };
}

export function serializeService(s: ServiceRow) {
  return {
    id: s.id,
    name: s.name,
    durationMin: s.durationMin,
    priceCents: s.priceCents,
    price: s.priceCents / 100,
    isActive: s.isActive,
  };
}
