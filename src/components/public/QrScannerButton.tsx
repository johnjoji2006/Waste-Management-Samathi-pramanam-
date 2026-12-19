"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { QrCode, Camera, ImageUp, X, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { extractUidFromQrPayload } from "@/lib/domain/uid";

interface QrScannerButtonProps {
  label?: string;
  variant?: "primary" | "secondary" | "green";
  className?: string;
}

export function QrScannerButton({
  label = "Scan QR Code",
  variant = "green",
  className = "",
}: QrScannerButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cameraState, setCameraState] = useState<"starting" | "scanning" | "unavailable">(
    "starting"
  );
  const [scanError, setScanError] = useState<string | null>(null);
  const [detectedUid, setDetectedUid] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDecodedPayload = useCallback(
    (rawData: string): boolean => {
      const uid = extractUidFromQrPayload(rawData);
      if (!uid) {
        setScanError(
          "Scanned QR code is not a valid Pramanam certificate. Point at the Samathi letterpad QR."
        );
        return false;
      }

      setScanError(null);
      setDetectedUid(uid);
      stopCamera();
      setTimeout(() => {
        setOpen(false);
        setDetectedUid(null);
        router.push(`/verify/${encodeURIComponent(uid)}`);
      }, 250);
      return true;
    },
    [router, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    let lastScanTime = 0;

    async function startCamera() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (!cancelled) {
          setCameraState("unavailable");
          setScanError(
            "Live camera access requires HTTPS or a supported browser. Upload or capture a photo of the QR code below."
          );
        }
        return;
      }

      try {
        const [{ default: jsQR }, stream] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          }),
        ]);

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;

        video.srcObject = stream;
        await video.play();

        if (!cancelled) {
          setCameraState("scanning");
          setScanError(null);
        }

        const tick = (now: number) => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;

          if (now - lastScanTime >= 120 && video.readyState === video.HAVE_ENOUGH_DATA) {
            lastScanTime = now;
            const canvas = canvasRef.current;
            const width = video.videoWidth;
            const height = video.videoHeight;

            if (width > 0 && height > 0) {
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, width, height);
                const imageData = ctx.getImageData(0, 0, width, height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: "attemptBoth",
                });

                if (code?.data) {
                  const matched = handleDecodedPayload(code.data);
                  if (matched) return;
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (cancelled) return;
        setCameraState("unavailable");
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Camera permission was denied. Allow camera access or scan from a photo below."
            : "Could not start the camera on this device. Upload or capture a photo of the QR code below.";
        setScanError(msg);
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, stopCamera, handleDecodedPayload]);

  function handleOpen() {
    setDetectedUid(null);
    setScanError(null);
    setCameraState("starting");
    setOpen(true);
  }

  function handleClose() {
    stopCamera();
    setOpen(false);
    setDetectedUid(null);
    setScanError(null);
  }

  function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanError(null);
    const imgUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      try {
        const canvas = document.createElement("canvas");
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setScanError("Unable to process image in this browser.");
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const { default: jsQR } = await import("jsqr");
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: "attemptBoth",
        });

        if (!code?.data) {
          setScanError("No QR code found in the selected image. Try a clearer photo.");
          return;
        }

        handleDecodedPayload(code.data);
      } finally {
        URL.revokeObjectURL(imgUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(imgUrl);
      setScanError("Could not read the selected image file.");
    };

    img.src = imgUrl;
  }

  const buttonStyles =
    variant === "primary"
      ? "bg-[#1a3b8b] text-white hover:bg-[#112966] border-[#1a3b8b] h-11 px-4 text-sm rounded-xl"
      : variant === "green"
        ? "bg-[#eaf7df] text-[#285410] hover:bg-[#dcf2ca] border-[#76c043]/50 h-9 px-3.5 text-xs font-mono rounded-lg"
        : "bg-[#f1f5f9] text-[#1a3b8b] hover:bg-[#e2e8f0] border-[#e1e4ed] h-11 px-4 text-sm rounded-xl";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center justify-center gap-2 border font-medium transition-colors duration-150 cursor-pointer ${buttonStyles} ${className}`}
      >
        <QrCode className="h-4 w-4 shrink-0" strokeWidth={1.75} />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-scanner-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#e1e4ed] bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Camera className="h-4 w-4 text-[#1a3b8b]" strokeWidth={1.75} />
                <div>
                  <h2 id="qr-scanner-title" className="text-base font-semibold text-[#1a3b8b]">
                    Scan Certificate QR
                  </h2>
                  <p className="text-xs text-[#444651]">
                    Point camera at the QR code on the letterpad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close QR scanner"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-900 border border-[#e1e4ed] flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`h-full w-full object-cover ${
                  cameraState === "scanning" ? "opacity-100" : "opacity-0"
                }`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {cameraState === "scanning" && !detectedUid && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-52 w-52 rounded-xl border-2 border-[#76c043] shadow-[0_0_0_9999px_rgba(15,23,42,0.5)]" />
                </div>
              )}

              {cameraState === "starting" && !detectedUid && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#76c043]" strokeWidth={1.75} />
                  <p className="text-sm">Starting camera...</p>
                </div>
              )}

              {cameraState === "unavailable" && !detectedUid && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-200 p-6 text-center">
                  <Camera className="h-7 w-7 text-slate-400" strokeWidth={1.5} />
                  <p className="text-sm font-medium">Camera unavailable</p>
                  <p className="text-xs text-slate-400">
                    Use the photo upload button below to scan a QR image
                  </p>
                </div>
              )}

              {detectedUid && (
                <div className="absolute inset-0 bg-[#146c38] flex flex-col items-center justify-center gap-2 text-white p-6 text-center">
                  <CheckCircle2 className="h-8 w-8 text-white" strokeWidth={1.75} />
                  <p className="text-sm">Certificate Detected</p>
                  <p className="font-mono text-lg font-semibold tracking-wider tabular-nums">
                    {detectedUid}
                  </p>
                  <p className="text-xs text-white/85">Opening verification...</p>
                </div>
              )}
            </div>

            {scanError && (
              <div
                role="alert"
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{scanError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-[#e1e4ed] bg-[#f8fafc] px-4 text-sm font-medium text-[#1a3b8b] hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <ImageUp className="h-4 w-4" strokeWidth={1.75} />
                <span>Scan from Photo</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="h-11 rounded-xl border border-[#e1e4ed] bg-white px-4 text-sm font-medium text-[#444651] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
