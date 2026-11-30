/**
 * Auth domain service — organization onboarding, staff invitations, acceptance.
 *
 * These operations touch identity/platform tables (users, tenants, memberships,
 * invitations, subscriptions, audit_logs). Only `subscriptions` has tenant RLS,
 * so we set `app.current_tenant` within the transaction before inserting it.
 */
import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  users,
  tenants,
  memberships,
  invitations,
  subscriptions,
  plans,
  auditLogs,
} from "@/lib/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { slugify } from "@/lib/utils/slug";
import type { InvitableRole } from "@/lib/validators/auth";
import { ServiceError } from "./errors";

const TRIAL_DAYS = 14;
const INVITE_TTL_DAYS = 7;

export { ServiceError };

async function uniqueSlug(base: string): Promise<string> {
  let slug = slugify(base);
  if (slug.length < 3) slug = `klinik-${Math.random().toString(36).slice(2, 7)}`;
  let candidate = slug;
  let n = 1;
  // Loop until unused.
  for (;;) {
    const [existing] = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
    candidate = `${slug}-${++n}`;
  }
}

/**
 * Register a new owner and provision a new tenant (organization) on a free trial.
 * Returns the created user id (caller then signs the user in).
 */
export async function registerOrganization(input: {
  name: string;
  email: string;
  password: string;
  orgName: string;
  slug?: string;
}): Promise<{ userId: string; tenantId: string; slug: string }> {
  const email = input.email.trim().toLowerCase();

  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingUser) {
    throw new ServiceError("EMAIL_TAKEN", "Email sudah terdaftar.");
  }

  const slug = input.slug ? await uniqueSlug(input.slug) : await uniqueSlug(input.orgName);
  const passwordHash = await hashPassword(input.password);

  const [freePlan] = await db
    .select({ id: plans.id })
    .from(plans)
    .where(eq(plans.code, "free"))
    .limit(1);
  if (!freePlan) throw new ServiceError("NO_PLAN", "Paket default tidak tersedia.");

  const result = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ email, passwordHash, name: input.name.trim(), locale: "id" })
      .returning({ id: users.id });

    const [tenant] = await tx
      .insert(tenants)
      .values({ name: input.orgName.trim(), slug, timezone: "Asia/Jakarta", locale: "id" })
      .returning({ id: tenants.id });

    await tx.insert(memberships).values({
      tenantId: tenant.id,
      userId: user.id,
      role: "owner",
      status: "active",
    });

    // subscriptions has tenant RLS — set context for this transaction.
    await tx.execute(sql`select set_config('app.current_tenant', ${tenant.id}, true)`);

    const now = new Date();
    const trialEnds = new Date(now.getTime() + TRIAL_DAYS * 86400000);
    await tx.insert(subscriptions).values({
      tenantId: tenant.id,
      planId: freePlan.id,
      status: "trialing",
      currentPeriodStart: now,
      currentPeriodEnd: trialEnds,
      trialEndsAt: trialEnds,
    });

    await tx.insert(auditLogs).values({
      tenantId: tenant.id,
      actorId: user.id,
      action: "tenant.created",
      entityType: "tenant",
      entityId: tenant.id,
      metadata: { slug, plan: "free" },
    });

    return { userId: user.id, tenantId: tenant.id, slug };
  });

  return result;
}

/**
 * Create a staff invitation. Returns the raw token so the caller can build a
 * shareable link (email delivery is simulated in this portfolio build).
 */
export async function inviteStaff(input: {
  tenantId: string;
  actorId: string;
  email: string;
  role: InvitableRole;
}): Promise<{ token: string; expiresAt: Date }> {
  const email = input.email.trim().toLowerCase();

  // Enforce the plan's staff quota before creating an invitation.
  const { assertCanAddStaff } = await import("./billing");
  await assertCanAddStaff(input.tenantId);

  // If the email already belongs to an active member, reject.
  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingUser) {
    const [m] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(eq(memberships.userId, existingUser.id), eq(memberships.tenantId, input.tenantId)),
      )
      .limit(1);
    if (m) throw new ServiceError("ALREADY_MEMBER", "Pengguna ini sudah menjadi anggota.");
  }

  const token = generateToken(24);
  const tokenHash = await hashToken(token);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86400000);

  await db.insert(invitations).values({
    tenantId: input.tenantId,
    email,
    role: input.role,
    tokenHash,
    expiresAt,
  });

  await db.insert(auditLogs).values({
    tenantId: input.tenantId,
    actorId: input.actorId,
    action: "staff.invited",
    entityType: "invitation",
    metadata: { email, role: input.role },
  });

  return { token, expiresAt };
}

/**
 * Accept an invitation. Creates the user account if needed, then links a
 * membership. Returns the invitee email so the caller can redirect to login.
 */
export async function acceptInvitation(input: {
  token: string;
  name?: string;
  password?: string;
}): Promise<{ email: string; tenantId: string }> {
  const tokenHash = await hashToken(input.token);

  const [invite] = await db
    .select()
    .from(invitations)
    .where(and(eq(invitations.tokenHash, tokenHash), isNull(invitations.acceptedAt)))
    .limit(1);

  if (!invite) throw new ServiceError("INVALID_INVITE", "Undangan tidak valid atau sudah digunakan.");
  if (invite.expiresAt.getTime() < Date.now()) {
    throw new ServiceError("EXPIRED_INVITE", "Undangan sudah kedaluwarsa.");
  }

  const email = invite.email.trim().toLowerCase();
  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  await db.transaction(async (tx) => {
    let userId: string;
    if (existingUser) {
      userId = existingUser.id;
    } else {
      if (!input.password || !input.name) {
        throw new ServiceError("NEED_ACCOUNT", "Nama dan password wajib untuk akun baru.");
      }
      const passwordHash = await hashPassword(input.password);
      const [created] = await tx
        .insert(users)
        .values({ email, passwordHash, name: input.name.trim(), emailVerifiedAt: new Date() })
        .returning({ id: users.id });
      userId = created.id;
    }

    const [alreadyMember] = await tx
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.tenantId, invite.tenantId)))
      .limit(1);
    if (!alreadyMember) {
      await tx.insert(memberships).values({
        tenantId: invite.tenantId,
        userId,
        role: invite.role,
        status: "active",
        invitedBy: null,
      });
    }

    await tx
      .update(invitations)
      .set({ acceptedAt: new Date() })
      .where(eq(invitations.id, invite.id));

    await tx.insert(auditLogs).values({
      tenantId: invite.tenantId,
      actorId: userId,
      action: "staff.joined",
      entityType: "membership",
      metadata: { email, role: invite.role },
    });
  });

  return { email, tenantId: invite.tenantId };
}
