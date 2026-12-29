"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  FolderOpen,
  ImagePlus,
  CheckSquare,
  Square,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface BackupItem {
  id: string;
  file: File;
  previewUrl: string;
  selected: boolean;
  status: "pending" | "uploading" | "done" | "error";
  errorMessage?: string;
}

interface MobileImageBackupModalProps {
  open: boolean;
  onClose: () => void;
}

export default function MobileImageBackupModal({
  open,
  onClose,
}: MobileImageBackupModalProps) {
  const [consentChecked, setConsentChecked] = useState(false);
  const [items, setItems] = useState<BackupItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "");
      folderInputRef.current.setAttribute("directory", "");
    }
  }, [open]);

  useEffect(() => {
    return () => {
      items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [items]);

  const selectedCount = useMemo(
    () => items.filter((item) => item.selected).length,
    [items],
  );

  const allSelected = items.length > 0 && selectedCount === items.length;

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;

    const nextItems: BackupItem[] = [];
    for (let i = 0; i < fileList.length; i += 1) {
      const file = fileList[i];
      if (!file.type.startsWith("image/")) continue;

      nextItems.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${i}-${crypto.randomUUID()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        selected: true,
        status: "pending",
      });
    }

    setSummary(
      nextItems.length === 0
        ? "No supported image files found in that selection."
        : `Loaded ${nextItems.length} image(s).`,
    );

    setItems((prev) => [...prev, ...nextItems]);
  }

  function toggleSelectAll() {
    const nextValue = !allSelected;
    setItems((prev) => prev.map((item) => ({ ...item, selected: nextValue })));
  }

  function toggleItem(id: string) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, selected: !item.selected } : item,
      ),
    );
  }

  function clearItems() {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setItems([]);
    setSummary(null);
  }

  async function handleBackupSelected() {
    if (!consentChecked) {
      setSummary("Please check the consent box first.");
      return;
    }

    const targets = items.filter(
      (item) => item.selected && item.status !== "done",
    );
    if (targets.length === 0) {
      setSummary("Select at least one pending image to back up.");
      return;
    }

    setIsUploading(true);
    setSummary(null);

    let successCount = 0;
    let failCount = 0;

    for (const target of targets) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.id
            ? { ...item, status: "uploading", errorMessage: undefined }
            : item,
        ),
      );

      try {
        const formData = new FormData();
        formData.append("consent", "true");
        formData.append("file", target.file);

        const res = await fetch("/api/backup/drive", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Upload failed");
        }

        successCount += 1;
        setItems((prev) =>
          prev.map((item) =>
            item.id === target.id ? { ...item, status: "done" } : item,
          ),
        );
      } catch (err) {
        failCount += 1;
        const message = err instanceof Error ? err.message : "Upload failed";
        setItems((prev) =>
          prev.map((item) =>
            item.id === target.id
              ? { ...item, status: "error", errorMessage: message }
              : item,
          ),
        );
      }
    }

    setIsUploading(false);
    setSummary(
      `Backup complete: ${successCount} uploaded, ${failCount} failed.`,
    );
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-neutral-900 text-neutral-100 border border-neutral-800 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
          <div>
            <h2 className="text-base font-semibold">
              Image Backup (Consent Required)
            </h2>
            <p className="text-xs text-neutral-400">
              Only image files you select are copied to the admin&apos;s private
              Drive folder.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="p-2 rounded-lg hover:bg-neutral-800 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 overflow-y-auto flex-1">
          {/* Consent */}
          <label className="flex items-start gap-3 p-3 rounded-xl bg-neutral-950 border border-neutral-800 text-xs leading-relaxed cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              disabled={isUploading}
              className="mt-0.5 h-4 w-4 accent-emerald-500"
            />
            <span>
              I consent to backing up my{" "}
              <strong>selected image files only</strong> to the room
              administrator&apos;s private Google Drive backup folder. Non-image
              files are excluded, and I can review or deselect items before
              upload.
            </span>
          </label>

          {/* Picker buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-sm font-medium disabled:opacity-50"
            >
              <ImagePlus className="w-4 h-4" />
              Select Images
            </button>

            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              disabled={isUploading}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-sm font-medium disabled:opacity-50"
            >
              <FolderOpen className="w-4 h-4" />
              Select Folder
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />

            <input
              ref={folderInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {/* Select All bar */}
          {items.length > 0 && (
            <div className="flex items-center justify-between text-xs text-neutral-300">
              <button
                type="button"
                onClick={toggleSelectAll}
                disabled={isUploading}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700"
              >
                {allSelected ? (
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Square className="w-4 h-4" />
                )}
                {allSelected ? "Deselect All" : "Select All"} ({selectedCount}/
                {items.length})
              </button>

              <button
                type="button"
                onClick={clearItems}
                disabled={isUploading}
                className="text-neutral-400 hover:text-neutral-200 underline"
              >
                Clear list
              </button>
            </div>
          )}

          {/* Thumbnail grid */}
          {items.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => !isUploading && toggleItem(item.id)}
                  className={`relative rounded-xl overflow-hidden border cursor-pointer aspect-square bg-neutral-950 ${
                    item.selected
                      ? "border-emerald-500"
                      : "border-neutral-800 opacity-60"
                  }`}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-full h-full object-cover"
                  />

                  <div className="absolute top-1.5 left-1.5">
                    {item.selected ? (
                      <CheckSquare className="w-5 h-5 text-emerald-400 bg-black/70 rounded" />
                    ) : (
                      <Square className="w-5 h-5 text-white bg-black/70 rounded" />
                    )}
                  </div>

                  {item.status === "uploading" && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-[11px] font-medium">
                      Uploading...
                    </div>
                  )}
                  {item.status === "done" && (
                    <div className="absolute top-1.5 right-1.5 bg-black/75 rounded-full p-0.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </div>
                  )}
                  {item.status === "error" && (
                    <div
                      title={item.errorMessage}
                      className="absolute top-1.5 right-1.5 bg-black/75 rounded-full p-0.5"
                    >
                      <AlertCircle className="w-4 h-4 text-red-400" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {summary && (
            <p className="text-xs text-neutral-300 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2">
              {summary}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-neutral-800 bg-neutral-950">
          <button
            type="button"
            onClick={onClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-xl text-sm bg-neutral-800 hover:bg-neutral-700 disabled:opacity-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleBackupSelected}
            disabled={isUploading || !consentChecked || selectedCount === 0}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40"
          >
            <Upload className="w-4 h-4" />
            {isUploading
              ? "Backing up..."
              : `Backup Selected (${selectedCount})`}
          </button>
        </div>
      </div>
    </div>
  );
}
