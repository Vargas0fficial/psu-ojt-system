import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { isValidEmail } from "@/lib/validation";
import { toPublicUser, updateParentEmail } from "@/lib/users";

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return fail("Not authenticated.", 401);
  if (session.role !== "intern") return fail("Only interns can set a parent email.", 403);

  const body = await req.json().catch(() => ({}));
  const value = typeof body.parentEmail === "string" ? body.parentEmail.trim() : "";

  // An empty value clears it (stops notifications).
  if (value && !isValidEmail(value)) return fail("Please enter a valid email address.");

  const updated = await updateParentEmail(session.id, value || null);
  if (!updated) return fail("Account not found.", 404);
  return ok(toPublicUser(updated));
}
