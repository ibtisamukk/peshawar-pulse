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
  const [guestName, setGuestName] = useState("");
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
    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      let activeUid = userId;
      let activeReporterName = userName;

      // Seamless 1-step guest auth if visitor hasn't signed in yet
      if (!activeUid) {
        const chosenName =
          guestName.trim() ||
          `Neighbor #${Math.floor(100 + Math.random() * 900)}`;
        const { data: anonData, error: anonError } =
          await supabase.auth.signInAnonymously({
            options: { data: { full_name: chosenName } },
          });
        if (anonError || !anonData.user) {
          setSubmitting(false);
          onClose();
          onRequireAuth("Sign in quickly to publish your Peshawar report.");
          return;
        }
        activeUid = anonData.user.id;
        activeReporterName = chosenName;
      }

      let photoUrl: string | null = null;

      if (photoFile) {
        const ext = photoFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `${activeUid}/${Date.now()}-${Math.random()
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
          reporter_id: activeUid,
          reporter_name: activeReporterName,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          aria-label="Close report dialog"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4">
          <h2 className="text-lg font-bold text-stone-900">
            Report a Local Issue
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Share what is happening in your area so neighbors can verify and
            surface it quickly.
          </p>
        </div>

        {/* Quick Examples */}
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-stone-500">Quick fill:</span>
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-100"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              What type of issue is this?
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
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500/20"
                        : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50"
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
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              What&apos;s happening?
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Broken water pipe flooding street in Hayatabad Phase 4"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Peshawar Area
              </label>
              <select
                value={area}
                onChange={(e) => {
                  setArea(e.target.value);
                  setCustomCoords(null);
                }}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 focus:border-emerald-600 focus:outline-none"
              >
                {PESHAWAR_NEIGHBORHOODS.map((n) => (
                  <option key={n.name} value={n.name}>
                    {n.name} ({n.zone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Landmark (optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="e.g. Near BRT Station #12"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          {customCoords && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
              <MapPin className="h-3.5 w-3.5" />
              Pinned from map ({customCoords.lat}, {customCoords.lng})
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-700">
              Additional details (optional)
            </label>
            <textarea
              rows={2}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="How severe is it? When did it start?"
              className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {!userId && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Your name (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Bilal · University Town"
                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700">
              Photo proof (optional)
            </label>
            {photoPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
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
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 text-xs font-semibold text-rose-600 shadow-sm hover:bg-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 px-4 py-3.5 text-xs font-medium text-stone-600 transition hover:border-emerald-500 hover:bg-emerald-50/40 hover:text-emerald-800">
                <Camera className="h-4 w-4 text-emerald-600" />
                <span>Add photo from camera or device (max 5MB)</span>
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
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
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
