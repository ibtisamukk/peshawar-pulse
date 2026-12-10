"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Loader2, MapPin, Trash2, X } from "lucide-react";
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
    label: "Road · Univ Town",
    title: "Deep potholes blocking left lane near University Town",
    category: "road_damage",
    area: "University Town",
    location_detail: "Old Bara Road turn",
    description:
      "Large potholes slowing traffic and creating hazards for bikes during evening hours.",
  },
  {
    label: "Garbage · Hayatabad",
    title: "Overflowing garbage container near Hayatabad Phase 3 market",
    category: "garbage",
    area: "Hayatabad",
    location_detail: "Phase 3 Chowk",
    description:
      "Waste has accumulated onto the sidewalk for 2 days and needs pickup.",
  },
  {
    label: "Lights · Saddar",
    title: "Streetlights dark along Saddar Mall corridor",
    category: "streetlight",
    area: "Saddar",
    location_detail: "Near Dean's Trade Centre",
    description:
      "Streetlights out since sunset making pedestrian crossings unsafe.",
  },
  {
    label: "Traffic · Ring Rd",
    title: "Heavy traffic congestion on Ring Road interchange",
    category: "traffic",
    area: "Ring Road",
    location_detail: "Hayatabad – Kohat Rd link",
    description: "Stalled freight trucks backing up traffic along the main lane.",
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
  const [area, setArea] = useState(PESHAWAR_NEIGHBORHOODS[2].name);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-md p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
          aria-label="Close report dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4">
          <h2 className="text-lg font-semibold text-zinc-50">
            Report a Local Issue
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Appears instantly across Peshawar so nearby residents can confirm if
            it is still happening.
          </p>
        </div>

        {/* Quick Examples */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-zinc-500">Examples:</span>
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Category
            </label>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                      active
                        ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
                        : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                    }`}
                  >
                    <CategoryIcon category={cat.id} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Issue title
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Broken water pipe flooding street in Hayatabad Phase 4"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Peshawar Area
              </label>
              <select
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setCustomCoords(null);
                }}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                {PESHAWAR_NEIGHBORHOODS.map((n) => (
                  <option key={n.name} value={n.name}>
                    {n.name} ({n.zone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Landmark (optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g. Near BRT Station #12"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {customCoords && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300">
              <MapPin className="h-3.5 w-3.5 text-emerald-400" />
              Map pin: {customCoords.lat}, {customCoords.lng}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Details (optional)
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="How severe is the issue?"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Photo proof (optional)
            </label>
            {photoPreview ? (
              <div className="relative overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="max-h-40 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                  }}
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-zinc-950/90 px-2 py-1 text-xs font-medium text-rose-300 hover:bg-zinc-900"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-800 bg-zinc-900/40 px-4 py-3.5 text-xs text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200">
                <Camera className="h-4 w-4 text-zinc-400" />
                <span>Upload photo (JPG, PNG, WebP · max 5MB)</span>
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
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-800 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submitting ? "Publishing..." : "Publish Report"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
