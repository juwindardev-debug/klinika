import { z } from "zod";
import { requireApiKey } from "@/lib/api/v1-auth";
import { listPatients, createPatient } from "@/lib/services/patients";
import { serializePatient } from "@/lib/api/v1-serializers";
import { patientSchema } from "@/lib/validators/operations";
import { logAudit } from "@/lib/services/audit";

/** GET /api/v1/patients?q= — list/search patients. Scope: patients:read */
export async function GET(req: Request) {
  const auth = await requireApiKey(req, "patients:read");
  if (!auth.ok) return auth.response;
  const q = new URL(req.url).searchParams.get("q") ?? undefined;
  const patients = await listPatients(auth.auth.tenantId, { q });
  return Response.json({ data: patients.map(serializePatient) });
}

/** POST /api/v1/patients — create a patient. Scope: patients:write */
export async function POST(req: Request) {
  const auth = await requireApiKey(req, "patients:write");
  if (!auth.ok) return auth.response;

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = patientSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: "validation_error", issues: parsed.error.issues },
      { status: 422 },
    );
  }
  const created = await createPatient(auth.auth.tenantId, parsed.data);
  await logAudit({
    tenantId: auth.auth.tenantId,
    actorId: null,
    action: "patient.created",
    entityType: "patient",
    entityId: created.id,
    metadata: { via: "api" },
  });
  return Response.json({ data: { id: created.id } }, { status: 201 });
}

export const dynamic = "force-dynamic";
void z;
