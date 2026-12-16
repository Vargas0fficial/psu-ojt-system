"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AlertTriangle, CheckCircle2, Printer, SwitchCamera } from "lucide-react";
import { api } from "@/lib/api-client";
import type { SessionUser } from "@/hooks/useSession";

type ScanResult = {
  action: "time-in" | "time-out";
  student: { name: string; course: string | null; avatar: string | null };
  date: string;
  timeIn: string | null;
  timeOut: string | null;
  duration: string | null;
  parentNotified: boolean;
};

type Facing = "user" | "environment";

const RESULT_MS = 10000;
const ERROR_MS = 4000;
/** Same QR code is ignored for this long after a scan (stops accidental double scans). */
const REPEAT_BLOCK_MS = 5000;

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export default function KioskPage() {
  const now = useClock();
  const [authState, setAuthState] = useState<"checking" | "ok" | "denied">("checking");
  const [facing, setFacing] = useState<Facing>("user");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const busyRef = useRef(false);
  const lastScanRef = useRef<{ code: string; at: number } | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scannerQueueRef = useRef<Promise<void>>(Promise.resolve());

  // The kiosk only works while a supervisor account is signed in on this tablet.
  useEffect(() => {
    let cancelled = false;
    api.get<SessionUser>("/api/auth/me").then((res) => {
      if (cancelled) return;
      setAuthState(res.success && res.data.role === "supervisor" ? "ok" : "denied");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const showTemporarily = useCallback((fn: () => void, ms: number) => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    fn();
    clearTimerRef.current = setTimeout(() => {
      setResult(null);
      setError(null);
      busyRef.current = false;
    }, ms);
  }, []);

  const handleCode = useCallback(
    async (code: string) => {
      const last = lastScanRef.current;
      const nowMs = Date.now();
      if (busyRef.current) return;
      if (last && last.code === code && nowMs - last.at < REPEAT_BLOCK_MS) return;

      busyRef.current = true;
      lastScanRef.current = { code, at: nowMs };

      const res = await api.post<ScanResult>("/api/kiosk/scan", { code });
      if (res.success) {
        showTemporarily(() => {
          setError(null);
          setResult(res.data);
        }, RESULT_MS);
      } else {
        showTemporarily(() => {
          setResult(null);
          setError(res.error);
        }, ERROR_MS);
      }
    },
    [showTemporarily]
  );

  // Camera + QR decoding. html5-qrcode touches `window`, so it's loaded lazily.
  //
  // Start/stop steps are chained on one queue so they never overlap. React
  // (Strict Mode in dev) mounts, unmounts and re-mounts effects immediately;
  // without the queue, the first scanner's <video> gets removed while its
  // play() is still pending ("AbortError: The play() request was interrupted").
  useEffect(() => {
    if (authState !== "ok") return;

    let cancelled = false;
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;

    scannerQueueRef.current = scannerQueueRef.current.then(async () => {
      if (cancelled) return;
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const instance = new Html5Qrcode("kiosk-reader");
        await instance.start(
          { facingMode: facing },
          {
            fps: 10,
            // Scan frame is 70% of the smaller video side, so it always fits
            // inside the camera image whatever the camera's aspect ratio is.
            qrbox: (viewfinderWidth, viewfinderHeight) => {
              const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.7);
              return { width: size, height: size };
            },
          },
          (decoded) => {
            void handleCode(decoded);
          },
          () => {
            /* no QR in frame — ignore */
          }
        );
        scanner = instance;
        if (!cancelled) setCameraError(null);
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? err.message
              : "Could not open the camera. Allow camera access and make sure the page uses HTTPS."
          );
        }
      }
    });

    return () => {
      cancelled = true;
      scannerQueueRef.current = scannerQueueRef.current.then(async () => {
        if (!scanner) return;
        try {
          await scanner.stop();
          scanner.clear();
        } catch {
          /* already stopped */
        }
        scanner = null;
      });
    };
  }, [authState, facing, handleCode]);

  useEffect(
    () => () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    },
    []
  );

  if (authState === "checking") {
    return <div className="min-h-screen bg-navy-950" />;
  }

  if (authState === "denied") {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center px-6 text-center">
        <div className="max-w-sm">
          <AlertTriangle className="h-10 w-10 text-gold-500 mx-auto mb-3" />
          <h1 className="text-white text-xl font-bold">Kiosk is not signed in</h1>
          <p className="text-white/60 text-sm mt-2">
            Sign in once with a <strong>supervisor</strong> account on this tablet, then open
            this page again. Students do not need to log in.
          </p>
          <Link
            href="/login"
            className="inline-block mt-5 rounded-xl bg-gold-500 hover:bg-gold-600 text-navy-950 font-semibold px-6 py-3 text-sm"
          >
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  const timeLabel = now
    ? now.toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true })
    : "";
  const dateLabel = now
    ? now.toLocaleDateString("en-US", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" })
    : "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white flex flex-col items-center px-4 py-6">
      <header className="no-print flex flex-col items-center text-center">
        <div className="h-16 w-16 rounded-full overflow-hidden ring-4 ring-white/10 bg-white shadow-lg mb-2">
          <Image src="/images/logo.jpg" alt="PSU seal" width={64} height={64} className="h-full w-full object-cover" />
        </div>
        <p className="text-xs tracking-widest text-white/60">PANGASINAN STATE UNIVERSITY</p>
        <h1 className="text-xl font-bold">OJT Attendance</h1>
        <p className="text-4xl font-semibold tabular-nums mt-3">{timeLabel || " "}</p>
        <p className="text-sm text-white/70">{dateLabel || " "}</p>
      </header>

      <main className="w-full max-w-md mt-6 flex flex-col items-center">
        <p className="no-print text-lg font-medium text-gold-500 mb-3 text-center">
          Put your QR code to scan
        </p>

        <div className="no-print relative w-full rounded-2xl overflow-hidden bg-black ring-4 ring-white/10 min-h-[320px]">
          <div id="kiosk-reader" className="w-full" />

          {cameraError && (
            <div className="absolute inset-0 flex items-center justify-center bg-navy-950/90 p-6 text-center text-sm text-red-200">
              {cameraError}
            </div>
          )}

          {(result || error) && (
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center p-6 text-center ${
                result ? "bg-success-600/95" : "bg-red-600/95"
              }`}
            >
              {result ? (
                <>
                  <CheckCircle2 className="h-14 w-14 mb-2" />
                  <p className="text-sm uppercase tracking-widest opacity-90">
                    {result.action === "time-in" ? "Time In recorded" : "Time Out recorded"}
                  </p>
                  <p className="text-3xl font-bold mt-1">{result.student.name}</p>
                  {result.student.course && <p className="text-sm opacity-90">{result.student.course}</p>}
                  <p className="text-2xl font-semibold mt-3 tabular-nums">
                    {result.action === "time-in" ? result.timeIn : result.timeOut}
                  </p>
                  {result.action === "time-out" && result.duration && (
                    <p className="text-sm mt-1">
                      In {result.timeIn} &middot; Total {result.duration}
                    </p>
                  )}
                  <p className="text-xs mt-3 opacity-90">
                    {result.parentNotified
                      ? "Parent/guardian will be notified by email."
                      : "No parent email on file, so no email was sent."}
                  </p>
                  <button
                    onClick={() => window.print()}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white/20 hover:bg-white/30 px-4 py-2 text-sm font-medium"
                  >
                    <Printer className="h-4 w-4" />
                    Print slip
                  </button>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-12 w-12 mb-2" />
                  <p className="text-lg font-semibold">{error}</p>
                </>
              )}
            </div>
          )}
        </div>

        <button
          onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          className="no-print mt-4 inline-flex items-center gap-2 text-xs text-white/60 hover:text-white"
        >
          <SwitchCamera className="h-4 w-4" />
          Switch camera
        </button>
      </main>

      {/* Print-only attendance slip */}
      {result && (
        <div className="print-slip hidden text-black">
          <p style={{ fontSize: 12, letterSpacing: 2 }}>PANGASINAN STATE UNIVERSITY</p>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>OJT Attendance Slip</h2>
          <hr />
          <p>Name: <strong>{result.student.name}</strong></p>
          {result.student.course && <p>Course: {result.student.course}</p>}
          <p>Date: {result.date}</p>
          <p>Time In: {result.timeIn ?? "-"}</p>
          <p>Time Out: {result.timeOut ?? "-"}</p>
          {result.duration && <p>Total: {result.duration}</p>}
        </div>
      )}

      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .print-slip { display: block !important; width: 80mm; padding: 8mm; font-family: sans-serif; }
          .print-slip p { margin: 2px 0; font-size: 13px; }
        }
        @page { size: auto; margin: 0; }
      `}</style>
    </div>
  );
}
