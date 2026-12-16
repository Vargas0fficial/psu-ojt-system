import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { getOrCreateQrToken } from "@/lib/users";

const QR_PREFIX = "PSUOJT:";

/** Returns the signed-in intern's QR payload (creates a token if they don't have one yet). */
export async function GET() {
  const session = await getSession();
  if (!session) return fail("Not authenticated.", 401);
  if (session.role !== "intern") return fail("Only interns have an attendance QR code.", 403);

  const token = await getOrCreateQrToken(session.id);
  if (!token) return fail("Account not found.", 404);
  return ok({ code: `${QR_PREFIX}${token}` });
}

/** Generates a brand-new QR payload; the old one stops working immediately. */
export async function POST(req: NextRequest) {
  void req;
  const session = await getSession();
  if (!session) return fail("Not authenticated.", 401);
  if (session.role !== "intern") return fail("Only interns have an attendance QR code.", 403);

  const token = await getOrCreateQrToken(session.id, true);
  if (!token) return fail("Account not found.", 404);
  return ok({ code: `${QR_PREFIX}${token}` });
}
