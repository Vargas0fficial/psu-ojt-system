"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, RefreshCw } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import { useToast } from "@/components/Toast";
import { DashboardShell } from "@/components/DashboardShell";
import { api } from "@/lib/api-client";

export default function MyQrPage() {
  const { user, logout, error, refresh } = useSession();
  const { toasts, showToast } = useToast();
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);

  const render = useCallback(async (code: string) => {
    const url = await QRCode.toDataURL(code, { width: 360, margin: 2, errorCorrectionLevel: "M" });
    setQrImage(url);
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api.get<{ code: string }>("/api/auth/qr").then(async (res) => {
      if (cancelled) return;
      if (res.success) await render(res.data.code);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [user, render]);

  async function handleRegenerate() {
    const confirmed = window.confirm(
      "Generate a new QR code? Your old printed QR will stop working right away."
    );
    if (!confirmed) return;
    setRegenerating(true);
    const res = await api.post<{ code: string }>("/api/auth/qr");
    setRegenerating(false);
    if (!res.success) {
      showToast(res.error, "error");
      return;
    }
    await render(res.data.code);
    showToast("New QR code generated. Print the new one.", "success");
  }

  return (
    <DashboardShell user={user} title="My QR Code" breadcrumb="Dashboard > My QR Code" onLogout={logout} toasts={toasts} error={error} onRetry={refresh}>
      <div className="max-w-md mx-auto rounded-xl border border-border bg-card p-6 text-center">
        <div className="qr-card">
          <p className="text-xs tracking-widest text-muted">PSU OJT ATTENDANCE</p>
          <h3 className="text-lg font-bold text-gray-900 mt-1">{user?.name ?? ""}</h3>
          {user?.course && <p className="text-sm text-muted">{user.course}</p>}

          <div className="mt-4 flex justify-center">
            {loading ? (
              <div className="h-[260px] w-[260px] rounded-lg bg-gray-100 animate-pulse" />
            ) : qrImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimize
              <img src={qrImage} alt="Your attendance QR code" width={260} height={260} />
            ) : (
              <p className="text-sm text-red-600">Could not load your QR code.</p>
            )}
          </div>
          <p className="text-xs text-muted mt-3">
            Show this to the kiosk camera to time in or out. Keep it private: anyone with this QR can log attendance as you.
          </p>
        </div>

        <div className="no-print flex flex-col sm:flex-row gap-2 justify-center mt-5">
          <button
            onClick={() => window.print()}
            disabled={!qrImage}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white text-sm font-medium px-4 py-2.5"
          >
            <Printer className="h-4 w-4" />
            Print QR
          </button>
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-sm font-medium px-4 py-2.5"
          >
            <RefreshCw className="h-4 w-4" />
            {regenerating ? "Generating..." : "Generate new QR"}
          </button>
        </div>
      </div>

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .qr-card, .qr-card * { visibility: visible !important; }
          .qr-card { position: absolute; left: 0; top: 0; width: 100%; text-align: center; padding: 20mm 0; }
        }
      `}</style>
    </DashboardShell>
  );
}
