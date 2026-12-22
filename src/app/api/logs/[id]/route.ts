import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getSession } from "@/lib/auth";
import { isValidDateString, isValidTimeString } from "@/lib/validation";
import { deleteLog, findLogById, logTimesChanged, updateLog, toPublicLog } from "@/lib/logs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const session = await getSession();
  if (!session) return fail("Not authenticated.", 401);

  const { id } = await params;
  const log = await findLogById(id);
  if (!log || log.userId.toString() !== session.id) return fail("Log not found.", 404);

  const body = await req.json().catch(() => ({}));

  // The edit form sends snake_case (log_date, time_in, ...). Earlier code only
  // read camelCase, so changes to the date and times were silently ignored.
  // Accept both spellings.
  const logDate = body.logDate ?? body.log_date;
  const timeIn = body.timeIn ?? body.time_in;
  const timeOut = body.timeOut ?? body.time_out;
  const remarks = body.remarks;
  const rawReason = body.editReason ?? body.edit_reason;
  const editReason = typeof rawReason === "string" ? rawReason.trim() : "";

  if (logDate !== undefined && !isValidDateString(String(logDate))) return fail("Invalid logDate.");
  if (timeIn !== undefined && !isValidTimeString(String(timeIn))) {
    return fail("Time In is required and must look like '08:02 AM'.");
  }
  if (timeOut !== undefined && timeOut !== null && timeOut !== "" && !isValidTimeString(String(timeOut))) {
    return fail("Time Out must look like '05:12 PM'.");
  }
  if (remarks !== undefined && remarks !== null && typeof remarks !== "string") {
    return fail("Remarks must be text.");
  }
  if (editReason.length > 300) return fail("Reason is too long (max 300 characters).");

  const fields = {
    logDate: logDate as string | undefined,
    timeIn: timeIn as string | undefined,
    timeOut: timeOut === undefined ? undefined : ((timeOut as string | null) || null),
    remarks: remarks as string | null | undefined,
  };

  if (logTimesChanged(log, fields) && !editReason) {
    return fail("Please add a reason for changing the date or time.");
  }

  const updated = await updateLog(log._id.toString(), fields, editReason);
  if (!updated) return fail("Failed to update log.", 500);

  return ok(toPublicLog(updated));
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await getSession();
  if (!session) return fail("Not authenticated.", 401);

  const { id } = await params;
  const log = await findLogById(id);
  if (!log || log.userId.toString() !== session.id) return fail("Log not found.", 404);

  await deleteLog(log._id.toString());
  return ok({ deleted: true });
}
