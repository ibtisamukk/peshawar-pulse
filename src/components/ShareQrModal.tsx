"use client";

import { useEffect, useState } from "react";
import { Check, Copy, QrCode, Radio, Smartphone, X } from "lucide-react";

interface ShareQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onlineCount: number;
  activeCount: number;
}

export function ShareQrModal({
  isOpen,
  onClose,
  onlineCount,
  activeCount,
}: ShareQrModalProps) {
  const [url, setUrl] = useState("https://peshawar-pulse.vercel.app");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUrl(window.location.origin);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&bgcolor=0b131a&color=34d399&margin=12&data=${encodeURIComponent(
    url
  )}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-emerald-500/40 bg-[#0b131a] p-6 text-center shadow-[0_0_60px_rgba(16,185,129,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close live QR"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
          <Radio className="h-3.5 w-3.5 animate-pulse" />
          Live Community Verification
        </div>

        <h2 className="mt-3 text-xl font-bold text-white">
          Test Peshawar Pulse Live!
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Scan on your phone, tap <strong className="text-amber-300">Still happening</strong> on
          any Peshawar issue, and watch the city map &amp; ranking update live on screen.
        </p>

        <div className="mx-auto my-5 flex w-fit flex-col items-center rounded-2xl border border-emerald-500/30 bg-[#0b131a] p-3 shadow-inner">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt="Scan to open Peshawar Pulse"
            width={220}
            height={220}
            className="rounded-xl"
          />
        </div>

        <div className="mb-4 flex items-center justify-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
            <strong className="font-mono text-white">{onlineCount}</strong> watching live
          </span>
          <span className="text-slate-600">•</span>
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-amber-400" />
            <strong className="font-mono text-white">{activeCount}</strong> active issues
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2">
          <code className="flex-1 truncate px-2 text-left font-mono text-xs text-emerald-300">
            {url}
          </code>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
