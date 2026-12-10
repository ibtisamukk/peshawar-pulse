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

  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&bgcolor=09090b&color=fafafa&margin=12&data=${encodeURIComponent(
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-950 p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-md p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
          aria-label="Close live QR"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-lg font-semibold text-zinc-50">
          Join Live Verification
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Scan to open Peshawar Pulse on your phone and tap{" "}
          <span className="font-medium text-zinc-200">Still happening</span> to
          watch updates sync live.
        </p>

        <div className="mx-auto my-5 flex w-fit items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 p-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrUrl}
            alt="Scan to open Peshawar Pulse"
            width={200}
            height={200}
            className="rounded-lg"
          />
        </div>

        <div className="mb-4 flex items-center justify-center gap-4 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-mono font-semibold text-zinc-100">{onlineCount}</span>{" "}
            live
          </span>
          <span className="text-zinc-700">·</span>
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-zinc-400" />
            <span className="font-mono font-semibold text-zinc-100">{activeCount}</span>{" "}
            active issues
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 p-1.5">
          <code className="flex-1 truncate px-2 text-left font-mono text-xs text-zinc-300">
            {url}
          </code>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
