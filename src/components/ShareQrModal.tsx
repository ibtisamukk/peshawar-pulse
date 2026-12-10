"use client";

import { useEffect, useState } from "react";
import { Check, Copy, QrCode, Smartphone, X } from "lucide-react";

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

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&bgcolor=ffffff&color=18181b&margin=12&data=${encodeURIComponent(
    url
  )}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          aria-label="Close QR dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-lg font-bold text-stone-900">
          Test Peshawar Pulse Live
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-stone-500">
          Scan on your phone, tap{" "}
          <span className="font-semibold text-amber-700">Still happening</span> on
          any report, and watch the live map update together.
        </p>

        <div className="mx-auto my-5 flex w-fit items-center justify-center rounded-2xl border border-stone-200 bg-white p-2.5 shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt="Scan to open Peshawar Pulse"
            width={200}
            height={200}
            className="rounded-lg"
          />
        </div>

        <div className="mb-4 flex items-center justify-center gap-4 text-xs text-stone-600">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-emerald-600" />
            <strong className="font-semibold text-stone-900">{onlineCount}</strong>{" "}
            neighbors online
          </span>
          <span className="text-stone-300">·</span>
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-stone-400" />
            <strong className="font-semibold text-stone-900">{activeCount}</strong>{" "}
            active issues
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 p-1.5">
          <code className="flex-1 truncate px-2 text-left text-xs text-stone-700">
            {url}
          </code>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
