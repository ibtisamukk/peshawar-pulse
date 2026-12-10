"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Camera,
  Loader2,
  MapPin,
  Radio,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CATEGORIES, PESHAWAR_NEIGHBORHOODS } from "@/lib/peshawar-data";
import { createClient } from "@/lib/supabase/client";
import type { CategoryId, Issue } from "@/lib/types";
import { CategoryIcon } from "./CategoryBadge";

interface ReportIssueModalProps {
  isOpen: boolean;
  userId: string | null;
  userName: string;
  initialLocation?: { lat: number; lng: number; area: string } | null;
  onClose: () => void;
  onCreated: (issue: Issue) => void;
  onRequireAuth: (reason: string) => void;
}

const QUICK_PRESETS: {
  label: string;
  title: string;
  category: CategoryId;
  area: string;
  location_detail: string;
  description: string;
}[] = [
  {
    label: "Road damage · Univ Town",
    title: "Deep potholes blocking left lane near University Town",
    category: "road_damage",
    area: "University Town",
    location_detail: "Old Bara Road turn",
    description:
      "Large water-filled potholes slowing traffic and damaging bikes during evening rush hour.",
  },
  {
    label: "Garbage · Hayatabad",
    title: "Overflowing garbage container near Hayatabad Phase 3 market",
    category: "garbage",
    area: "Hayatabad",
    location_detail: "Phase 3 Chowk",
    description:
      "Waste has accumulated onto the sidewalk for 2 days and needs urgent WSSP pickup.",
  },
  {
    label: "Streetlights · Saddar",
    title: "Entire row of streetlights dark along Saddar Mall corridor",
    category: "streetlight",
    area: "Saddar",
    location_detail: "Near Dean's Trade Centre",
    description:
      "Streetlights out since sunset making pedestrian crossings unsafe.",
  },
  {
    label: "Traffic · Ring Road",
    title: "Severe bottleneck & stalled trucks on Ring Road interchange",
    category: "traffic",
    area: "Ring Road",
    location_detail: "Hayatabad – Kohat Rd link",
    description:
      "Heavy freight congestion backing up traffic for over 1 km.",
  },
];

export function ReportIssueModal({
  isOpen,
  userId,
  userName,
  initialLocation,
  onClose,
  onCreated,
  onRequireAuth,
}: ReportIssueModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId>("road_damage");
  const [area, setArea] = useState(PESHAWAR_NEIGHBORHOODS[2].name); // University Town
  const [locationDetail, setLocationDetail] = useState("");
  const [description, setDescription] = useState("");
  const [customCoords, setCustomCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialLocation) {
      setArea(initialLocation.area);
      setCustomCoords({ lat: initialLocation.lat, lng: initialLocation.lng });
    }
  }, [initialLocation]);

  if (!isOpen) return null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Photo must be under 5MB.");
      return;
    }
    setError(null);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function applyPreset(preset: (typeof QUICK_PRESETS)[number]) {
    setTitle(preset.title);
    setCategory(preset.category);
    setArea(preset.area);
    setLocationDetail(preset.location_detail);
    setDescription(preset.description);
    setCustomCoords(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!userId) {
      onRequireAuth("Sign in to publish a live report to Peshawar Pulse.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      let photoUrl: string | null = null;

      // Upload optional photo proof to Supabase Storage bucket `issue-photos`
      if (photoFile) {
        const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `${userId}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("issue-photos")
          .upload(filePath, photoFile, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(`Photo upload failed: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from("issue-photos")
          .getPublicUrl(filePath);
        photoUrl = publicUrlData.publicUrl;
      }

      const areaObj =
        PESHAWAR_NEIGHBORHOODS.find((n) => n.name === area) ||
        PESHAWAR_NEIGHBORHOODS[0];

      // Slight organic jitter around neighborhood center if no exact map pin was dropped
      const lat =
        customCoords?.lat ??
        Number((areaObj.lat + (Math.random() - 0.5) * 0.008).toFixed(5));
      const lng =
        customCoords?.lng ??
        Number((areaObj.lng + (Math.random() - 0.5) * 0.008).toFixed(5));

      const { data, error: insertError } = await supabase
        .from("issues")
        .insert({
          title: title.trim(),
          description: description.trim(),
          category,
          area,
          location_detail: locationDetail.trim(),
          lat,
          lng,
          photo_url: photoUrl,
          reporter_id: userId,
          reporter_name: userName,
        })
        .select("*")
        .single();

      if (insertError) throw insertError;

      // Reset form cleanly
      setTitle("");
      setDescription("");
      setLocationDetail("");
      setPhotoFile(null);
      setPhotoPreview(null);
      setCustomCoords(null);
      onCreated(data as Issue);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish report.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-500/30 bg-[#0b131a] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          aria-label="Close report dialog"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            <Radio className="h-3 w-3 animate-pulse" />
            Broadcast Live to Peshawar
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">
            Report a Local Problem
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Your report appears on every screen instantly so others nearby can tap{" "}
            <strong className="text-amber-300">Still happening</strong> to verify it.
          </p>
        </div>

        {/* One-Click Quick Examples */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-400">
            <Sparkles className="h-3 w-3 text-emerald-400" />
            <span>Quick fill examples:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="rounded-full border border-slate-700/90 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-200"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Category Picker */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Issue Category
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                      active
                        ? `${cat.bgClass} ${cat.textClass} ${cat.borderClass} ring-1 ring-white/20`
                        : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <CategoryIcon category={cat.id} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              What is happening?
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Broken main water pipe flooding street in Hayatabad Phase 4"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {/* Area & Landmark */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Peshawar Area
              </label>
              <select
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setCustomCoords(null);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
              >
                {PESHAWAR_NEIGHBORHOODS.map((n) => (
                  <option key={n.name} value={n.name}>
                    {n.name} ({n.zone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Exact street / landmark (optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g. Near BRT Station #12"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          {customCoords && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300">
              <MapPin className="h-3.5 w-3.5" />
              Pinned from map: {customCoords.lat}, {customCoords.lng}
            </div>
          )}

          {/* Description */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Additional details (optional)
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="How severe is it? Since when has it been happening?"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {/* Supabase Storage Photo Evidence */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Photo evidence (optional · stored in Supabase Storage)
            </label>
            {photoPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="max-h-44 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/85 px-2 py-1 text-xs font-medium text-rose-300 hover:bg-slate-900"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 px-4 py-4 text-xs text-slate-400 transition hover:border-emerald-500/50 hover:text-emerald-200">
                <Camera className="h-4 w-4 text-emerald-400" />
                <span>Attach a photo from camera or device (JPG/PNG/WebP · max 5MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Radio className="h-4 w-4" />
              )}
              <span>{submitting ? "Publishing live..." : "Publish Live Report"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
