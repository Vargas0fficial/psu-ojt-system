"use client";

import { useState } from "react";
import { Pencil, Trash2, AlertTriangle, MessageSquareText } from "lucide-react";
import { StatusBadge } from "./StatCard";
import { Modal } from "./Modal";
import { formatDateLabel, formatDateTimeLabel, todayDateString } from "@/lib/time";
import type { LogRow, ApprovalStatus } from "@/lib/types";

const APPROVAL_STYLES: Record<ApprovalStatus, string> = {
  pending: "bg-gray-100 text-gray-500",
  approved: "bg-success-50 text-success-600",
  flagged: "bg-red-50 text-red-600",
};

const APPROVAL_LABELS: Record<ApprovalStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  flagged: "Flagged",
};

/** Remarks the system adds by itself are not shown as an intern's note. */
const SYSTEM_REMARK = "Kiosk scan";

function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${APPROVAL_STYLES[status]}`}>
      {APPROVAL_LABELS[status]}
    </span>
  );
}

function EditedPill({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title="This was edited. Click to see the original and the reason."
      className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-gold-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gold-600 hover:bg-gold-500/25"
    >
      <Pencil className="h-2.5 w-2.5" />
      Edited
    </button>
  );
}

/** Compares clock labels ignoring spacing and zero-padding ("8:02 AM" = "08:02 AM"). */
function norm(label: string | null | undefined): string {
  return (label ?? "").replace(/\s+/g, "").toUpperCase().replace(/^0/, "");
}

export function LogTable({
  logs,
  onEdit,
  onDelete,
  onReview,
  showApproval = false,
  emptyMessage = "No time logs yet.",
}: {
  logs: LogRow[];
  onEdit?: (log: LogRow) => void;
  onDelete?: (log: LogRow) => void;
  onReview?: (log: LogRow) => void;
  showApproval?: boolean;
  emptyMessage?: string;
}) {
  const editable = Boolean(onEdit || onDelete || onReview);
  const today = todayDateString();
  const [viewingRemark, setViewingRemark] = useState<LogRow | null>(null);
  const [viewingDetails, setViewingDetails] = useState<LogRow | null>(null);

  if (logs.length === 0) {
    return <p className="text-sm text-muted py-8 text-center">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto -mx-4 sm:mx-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted border-b border-border">
            <th className="py-2.5 px-4 sm:px-2 font-medium">Date</th>
            <th className="py-2.5 px-2 font-medium">Time In</th>
            <th className="py-2.5 px-2 font-medium">Time Out</th>
            <th className="py-2.5 px-2 font-medium">Total Hours</th>
            <th className="py-2.5 px-2 font-medium">Status</th>
            {showApproval && <th className="py-2.5 px-2 font-medium">Approval</th>}
            {editable && <th className="py-2.5 px-2 font-medium text-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => {
            const isIncomplete = log.status === "Time In" && log.log_date !== today;
            const edited = Boolean(log.edited);
            const dateEdited = edited && Boolean(log.originalLogDate) && log.originalLogDate !== log.log_date;
            const inEdited = edited && norm(log.originalTimeIn) !== norm(log.time_in);
            const outEdited = edited && norm(log.originalTimeOut) !== norm(log.time_out);
            const hasNote = Boolean(log.remarks) && log.remarks !== SYSTEM_REMARK;
            return (
              <tr key={log.id} className="border-b border-border last:border-0 hover:bg-surface/60">
                <td className="py-3 px-4 sm:px-2 whitespace-nowrap text-gray-900">
                  {formatDateLabel(log.log_date)}
                  {dateEdited && <EditedPill onClick={() => setViewingDetails(log)} />}
                  {hasNote && (
                    <button
                      onClick={() => setViewingDetails(log)}
                      className="ml-1.5 align-middle p-0.5 rounded text-gray-400 hover:text-navy-800 hover:bg-navy-900/5"
                      aria-label="View remarks"
                      title="View remarks"
                    >
                      <MessageSquareText className="h-3.5 w-3.5" />
                    </button>
                  )}
                </td>
                <td className="py-3 px-2 whitespace-nowrap text-gray-700">
                  {log.time_in ?? "-"}
                  {inEdited && <EditedPill onClick={() => setViewingDetails(log)} />}
                </td>
                <td className="py-3 px-2 whitespace-nowrap text-gray-700">
                  {log.time_out ?? "-"}
                  {outEdited && <EditedPill onClick={() => setViewingDetails(log)} />}
                </td>
                <td className="py-3 px-2 whitespace-nowrap text-gray-700">{log.duration}</td>
                <td className="py-3 px-2 whitespace-nowrap">
                  {isIncomplete ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium bg-red-50 text-red-600"
                      title="Time In recorded but never timed out."
                    >
                      <AlertTriangle className="h-3 w-3" />
                      Incomplete
                    </span>
                  ) : (
                    <StatusBadge status={log.status} />
                  )}
                </td>
                {showApproval && (
                  <td className="py-3 px-2 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <ApprovalBadge status={log.approvalStatus} />
                      {log.supervisorRemark && (
                        <button
                          onClick={() => setViewingRemark(log)}
                          className="p-0.5 rounded text-gray-400 hover:text-navy-800 hover:bg-navy-900/5"
                          aria-label="View supervisor comment"
                          title="View comment"
                        >
                          <MessageSquareText className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
                {editable && (
                  <td className="py-3 px-2">
                    <div className="flex items-center justify-end gap-1">
                      {onReview && (
                        <button
                          onClick={() => onReview(log)}
                          className="px-2.5 py-1 rounded-md text-xs font-medium text-navy-800 hover:bg-navy-900/5"
                        >
                          Review
                        </button>
                      )}
                      {onEdit && (
                        <button
                          onClick={() => onEdit(log)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-navy-800 hover:bg-navy-900/5"
                          aria-label="Edit log"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(log)}
                          className="p-1.5 rounded-md text-gray-400 hover:text-red-600 hover:bg-red-50"
                          aria-label="Delete log"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <Modal open={Boolean(viewingRemark)} onClose={() => setViewingRemark(null)} widthClass="max-w-sm">
        {viewingRemark && (
          <>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-semibold text-gray-900">Supervisor Comment</h2>
              <ApprovalBadge status={viewingRemark.approvalStatus} />
            </div>
            <p className="text-xs text-muted mb-3">{formatDateLabel(viewingRemark.log_date)}</p>
            <p className="text-sm text-gray-700 whitespace-pre-wrap rounded-lg bg-surface p-3">
              {viewingRemark.supervisorRemark}
            </p>
          </>
        )}
      </Modal>

      <Modal open={Boolean(viewingDetails)} onClose={() => setViewingDetails(null)} widthClass="max-w-sm">
        {viewingDetails && (
          <>
            <h2 className="text-sm font-semibold text-gray-900 mb-1">Log Details</h2>
            <p className="text-xs text-muted mb-3">{formatDateLabel(viewingDetails.log_date)}</p>

            {viewingDetails.remarks && viewingDetails.remarks !== SYSTEM_REMARK && (
              <div className="mb-3">
                <p className="text-xs text-muted mb-1">Remarks</p>
                <p className="text-sm text-gray-700 whitespace-pre-wrap rounded-lg bg-surface p-3">
                  {viewingDetails.remarks}
                </p>
              </div>
            )}

            {viewingDetails.edited && (
              <div className="rounded-lg border border-gold-500/40 bg-gold-500/10 p-3 text-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-gold-600 mb-2">
                  Edited
                  {viewingDetails.editedAt ? ` on ${formatDateTimeLabel(viewingDetails.editedAt)}` : ""}
                </p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-gray-700">
                  <dt className="text-muted">Date</dt>
                  <dd>
                    {viewingDetails.originalLogDate && viewingDetails.originalLogDate !== viewingDetails.log_date
                      ? `${formatDateLabel(viewingDetails.originalLogDate)} \u2192 ${formatDateLabel(viewingDetails.log_date)}`
                      : formatDateLabel(viewingDetails.log_date)}
                  </dd>
                  <dt className="text-muted">Time In</dt>
                  <dd>
                    {norm(viewingDetails.originalTimeIn) !== norm(viewingDetails.time_in)
                      ? `${viewingDetails.originalTimeIn ?? "-"} \u2192 ${viewingDetails.time_in ?? "-"}`
                      : (viewingDetails.time_in ?? "-")}
                  </dd>
                  <dt className="text-muted">Time Out</dt>
                  <dd>
                    {norm(viewingDetails.originalTimeOut) !== norm(viewingDetails.time_out)
                      ? `${viewingDetails.originalTimeOut ?? "-"} \u2192 ${viewingDetails.time_out ?? "-"}`
                      : (viewingDetails.time_out ?? "-")}
                  </dd>
                </dl>
                <p className="text-xs text-muted mt-3 mb-1">Reason</p>
                <p className="whitespace-pre-wrap text-gray-800">
                  {viewingDetails.editReason || "No reason was given."}
                </p>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
