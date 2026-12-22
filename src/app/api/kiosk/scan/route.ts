import { NextRequest } from "next/server";
import { after } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { findUserByQrToken } from "@/lib/users";
import {
  computeDurationLabel,
  createTimeInLog,
  findOpenLogForToday,
  setTimeOut,
} from "@/lib/logs";
import { formatDateLabel, manilaNow } from "@/lib/time";
import { sendAttendanceEmail } from "@/lib/email";

/** Prefix on the QR payload so random QR codes are rejected quickly. */
const QR_PREFIX = "PSUOJT:";
/** Ignore a second scan within this many seconds of the time-in (accidental double scan). */
const COOLDOWN_SECONDS = 60;
/** false = one time-in/out pair per day. true = every extra scan after time-out starts a new session. */
const ALLOW_MULTIPLE_SESSIONS = false;

export async function POST(req: NextRequest) {
  // The kiosk tablet is signed in once with a supervisor account, so only that
  // device can record attendance. (Students never log in on the shared tablet.)
  const session = await getSession();
  if (!session) return fail("Kiosk is not signed in. Please log in as a supervisor.", 401);
  if (session.role !== "supervisor") return fail("Only a supervisor account can run the kiosk.", 403);

  const body = await req.json().catch(() => ({}));
  const raw = typeof body.code === "string" ? body.code.trim() : "";
  if (!raw.startsWith(QR_PREFIX)) return fail("This is not a valid OJT QR code.", 400);

  const user = await findUserByQrToken(raw.slice(QR_PREFIX.length));
  if (!user) return fail("QR code not recognized. Ask the student to get their latest QR.", 404);

  // This kiosk only records interns assigned to the supervisor who is signed in
  // on it. (toString() also covers older records that saved supervisorId as text.)
  const assignedSupervisorId = user.supervisorId ? user.supervisorId.toString() : null;
  if (!assignedSupervisorId) {
    return fail(
      `${user.name} has no supervisor assigned yet. Set your supervisor in your account first.`,
      403
    );
  }
  if (assignedSupervisorId !== session.id) {
    return fail(`${user.name} is not assigned to this kiosk's supervisor.`, 403);
  }

  const { date, time } = manilaNow();
  const latest = await findOpenLogForToday(user._id.toString(), date);

  const student = {
    name: user.name,
    course: user.course,
    avatar: user.avatar ?? null,
  };

  let action: "time-in" | "time-out";
  let timeIn: string | null;
  let timeOut: string | null = null;
  let duration: string | null = null;

  if (!latest || (latest.status === "Completed" && ALLOW_MULTIPLE_SESSIONS)) {
    const created = await createTimeInLog(user._id.toString(), date, time, "Kiosk scan");
    action = "time-in";
    timeIn = created.timeIn;
  } else if (latest.status === "Time In") {
    const secondsSince = (Date.now() - latest.createdAt.getTime()) / 1000;
    if (secondsSince < COOLDOWN_SECONDS) {
      return fail(`${user.name} just timed in. Please wait a minute before timing out.`, 429);
    }
    const updated = await setTimeOut(latest._id.toString(), time);
    if (!updated) return fail("Could not save time-out. Please scan again.", 500);
    action = "time-out";
    timeIn = updated.timeIn;
    timeOut = updated.timeOut;
    duration = computeDurationLabel(updated.timeIn, updated.timeOut);
  } else {
    return fail(`${user.name} has already completed today's attendance.`, 409);
  }

  const parentEmail = user.parentEmail ?? null;

  // Send the email after the response so the kiosk isn't kept waiting on SMTP.
  if (parentEmail) {
    after(async () => {
      try {
        await sendAttendanceEmail(parentEmail, {
          studentName: user.name,
          action,
          time,
          dateLabel: formatDateLabel(date),
          duration: duration ?? undefined,
        });
      } catch (err) {
        console.error("[kiosk] Failed to send parent notification:", err);
      }
    });
  }

  return ok({
    action,
    student,
    date,
    timeIn,
    timeOut,
    duration,
    parentNotified: Boolean(parentEmail),
  });
}
