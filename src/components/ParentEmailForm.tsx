"use client";

import { useState } from "react";
import { api } from "@/lib/api-client";

export function ParentEmailForm({
  initialEmail,
  onResult,
  onSaved,
}: {
  initialEmail: string | null;
  onResult: (message: string, type: "success" | "error") => void;
  onSaved?: () => void;
}) {
  const [value, setValue] = useState(initialEmail ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await api.post("/api/auth/parent-email", { parentEmail: value });
    setSaving(false);
    if (!res.success) {
      onResult(res.error, "error");
      return;
    }
    onResult(value.trim() ? "Parent email saved." : "Parent email removed.", "success");
    onSaved?.();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div>
        <label className="text-xs text-muted mb-1 block">Parent / Guardian Email</label>
        <input
          type="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="parent@example.com"
          className="w-full rounded-lg border border-border px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-navy-800/30"
        />
        <p className="text-xs text-muted mt-1">
          They get an email every time you time in or out at the kiosk. Leave blank to turn this off.
        </p>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg text-sm font-medium bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white transition-colors"
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}
