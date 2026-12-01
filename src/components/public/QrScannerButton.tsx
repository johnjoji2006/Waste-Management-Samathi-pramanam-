"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import jsQR from "jsqr";
import { QrCode, Camera, ImageUp, X, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { extractUidFromQrPayload } from "@/lib/domain/uid";

interface QrScannerButtonProps {
  label?: string;
  variant?: "primary" | "secondary";
  className?: string;
}

export function QrScannerButton({
  label = "Scan QR Code",
  variant = "secondary",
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
            "Live camera access requires HTTPS or a supported browser. You can upload or take a photo of the QR code below."
          );
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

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
            : "Could not start the camera on this device. You can still upload or snap a photo of the QR code below.";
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

    img.onload = () => {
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
      ? "bg-teal-700 text-white hover:bg-teal-800 border-teal-700"
      : "bg-white text-teal-800 hover:bg-teal-50 border-teal-700";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border-2 px-5 py-3 text-base font-semibold shadow-xs transition cursor-pointer min-h-[50px] ${buttonStyles} ${className}`}
      >
        <QrCode className="h-5 w-5 shrink-0" />
        <span>{label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-scanner-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <h2 id="qr-scanner-title" className="text-base font-bold text-slate-900">
                    Scan Certificate QR
                  </h2>
                  <p className="text-xs text-slate-500">
                    Point camera at the QR code on the letterpad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close QR scanner"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Camera Viewfinder */}
            <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-slate-900 border border-slate-300 flex items-center justify-center">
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
                  <div className="h-52 w-52 rounded-2xl border-4 border-teal-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.45)]" />
                </div>
              )}

              {cameraState === "starting" && !detectedUid && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white p-4 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-teal-400" />
                  <p className="text-sm font-medium">Starting camera...</p>
                </div>
              )}

              {cameraState === "unavailable" && !detectedUid && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-200 p-6 text-center">
                  <Camera className="h-9 w-9 text-slate-400" />
                  <p className="text-sm font-semibold">Camera unavailable</p>
                  <p className="text-xs text-slate-400">
                    Use the photo upload button below to scan a QR image.
                  </p>
                </div>
              )}

              {detectedUid && (
                <div className="absolute inset-0 bg-emerald-950/90 flex flex-col items-center justify-center gap-2 text-white p-6 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-400" />
                  <p className="text-sm font-semibold">Certificate Detected</p>
                  <p className="font-mono text-lg font-extrabold tracking-wider">{detectedUid}</p>
                  <p className="text-xs text-emerald-200">Opening verification...</p>
                </div>
              )}
            </div>

            {scanError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}

            {/* Photo / Gallery fallback */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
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
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer min-h-[44px]"
              >
                <ImageUp className="h-4 w-4 text-teal-700" />
                <span>Scan from Photo / Image</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer min-h-[44px]"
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
