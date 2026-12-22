import { useQueryClient } from "@tanstack/react-query";
import { motion, useReducedMotion } from "motion/react";
import { UploadCloud } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import {
  ExpandableScreen,
  ExpandableScreenTrigger,
  ExpandableScreenContent,
  type OriginRect,
} from "@/components/ui/expandable-screen";
import { GlobalLoader } from "@/components/ui/GlobalLoader";
import { datasetService } from "@/services/datasetService";
import { formatBytes } from "@/utils/format";

export interface UploadDatasetModalProps {
  open: boolean;
  workspaceId: string | undefined;
  onClose: () => void;
  onUploaded?: () => void;
  originRect?: OriginRect | null;
  layoutId?: string;
  /** Optional trigger element rendered with shared layoutId so it morphs directly into the screen. */
  trigger?: React.ReactNode;
}

/**
 * Full-screen Expandable Upload Dataset experience rendered via Portal to
 * `document.body` so page-level transform animations (`.nexora-tab-enter`) can
 * never trap it behind headers/tables or cause background text bleed-through.
 */
export function UploadDatasetModal({
  open,
  workspaceId,
  onClose,
  onUploaded,
  originRect,
  layoutId = "nexora-upload-dataset-screen",
  trigger,
}: UploadDatasetModalProps) {
  const queryClient = useQueryClient();
  const reduce = useReducedMotion();
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const resetAndClose = () => {
    if (uploading) return;
    setUploadFile(null);
    setUploadName("");
    setUploadError(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspaceId || !uploadFile) return;

    setUploading(true);
    setUploadError(null);
    try {
      await datasetService.upload(
        workspaceId,
        uploadFile,
        uploadName.trim() || undefined
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["datasets"] }),
        queryClient.invalidateQueries({ queryKey: ["datasets-ready"] }),
        queryClient.invalidateQueries({ queryKey: ["bi-dashboard"] }),
      ]);
      setUploadFile(null);
      setUploadName("");
      setUploadError(null);
      onClose();
      onUploaded?.();
    } catch (err: unknown) {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data
          ?.detail ||
        "Failed to upload dataset. Please check the file and try again.";
      setUploadError(detail);
    } finally {
      setUploading(false);
    }
  };

  return (
    <ExpandableScreen
      layoutId={layoutId}
      expanded={open}
      originRect={originRect}
      onExpandChange={(next) => {
        if (!next) resetAndClose();
      }}
      triggerRadius="9999px"
      contentRadius="24px"
      animationDuration={0.34}
    >
      {trigger && <ExpandableScreenTrigger>{trigger}</ExpandableScreenTrigger>}
      <ExpandableScreenContent
        closeOnBackdropClick={!uploading}
        className="overflow-hidden border-emerald-200/30"
      >
        {/* Subtle animated emerald/teal ambient background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <motion.div
            animate={
              reduce
                ? undefined
                : { x: [0, 36, -18, 0], y: [0, -24, 22, 0], scale: [1, 1.12, 0.96, 1] }
            }
            transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-emerald-400/25 blur-3xl"
          />
          <motion.div
            animate={
              reduce
                ? undefined
                : { x: [0, -32, 20, 0], y: [0, 26, -18, 0], scale: [1, 0.94, 1.1, 1] }
            }
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-teal-300/20 blur-3xl"
          />
          <motion.div
            animate={reduce ? undefined : { opacity: [0.18, 0.34, 0.18] }}
            transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-0 [background-image:radial-gradient(rgba(167,243,208,0.28)_1px,transparent_1px)] [background-size:24px_24px]"
          />
        </div>

        <div className="relative z-10 mx-auto flex w-full flex-col items-center gap-8 p-6 sm:p-10 lg:flex-row lg:gap-14 lg:p-14">
          {/* Left Minimal Editorial Text Block */}
          <div className="flex w-full flex-1 flex-col justify-center">
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-emerald-200/80">
              Data Ingestion
            </span>
            <h2
              id="upload-dataset-modal-title"
              className="mt-4 text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl"
            >
              Import your data.
            </h2>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-emerald-50/75">
              Drop in CSV or Excel files. Schema inference, quality checks, and
              immutable versioning happen automatically.
            </p>
            <div className="mt-8 grid max-w-sm grid-cols-3 gap-4 border-t border-emerald-200/20 pt-6">
              <div>
                <p className="text-xs font-semibold text-white">Formats</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  CSV · XLSX
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">Profiling</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Automated
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-white">History</p>
                <p className="mt-0.5 font-mono text-[11px] text-emerald-200/70">
                  Versioned
                </p>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="w-full flex-1">
            <div className="rounded-[22px] border border-emerald-200/20 bg-white/[0.07] p-5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] backdrop-blur-md sm:p-7">
              {uploadError && (
                <div
                  role="alert"
                  className="nexora-error-shake mb-4 rounded-xl border border-rose-400/25 bg-rose-500/15 px-4 py-2.5 text-xs font-medium text-rose-200"
                >
                  {uploadError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="upload-dataset-name"
                    className="block font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-emerald-100/85"
                  >
                    Dataset Name (Optional)
                  </label>
                  <input
                    id="upload-dataset-name"
                    type="text"
                    value={uploadName}
                    onChange={(e) => setUploadName(e.target.value)}
                    placeholder="Defaults to filename"
                    className="sq-input mt-2 h-11 w-full rounded-xl border border-emerald-200/25 bg-[#04241a]/75 px-4 text-sm text-white placeholder:text-emerald-100/45 focus:border-emerald-200/75 focus:bg-[#062d21]/90 focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-emerald-100/85">
                    Source File *
                  </span>
                  <label
                    data-dropzone="true"
                    className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-200/35 bg-[#04241a]/65 px-6 py-10 text-center transition-colors hover:border-white/70 hover:bg-emerald-300/[0.12]"
                  >
                    <UploadCloud className="h-9 w-9 text-emerald-200" />
                    <span className="mt-3 text-sm font-semibold text-white">
                      {uploadFile
                        ? uploadFile.name
                        : "Choose CSV, XLSX, or XLS file"}
                    </span>
                    <span className="mt-1 text-xs text-emerald-100/65">
                      {uploadFile
                        ? formatBytes(uploadFile.size)
                        : "Click to browse your computer"}
                    </span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      className="hidden"
                      onChange={(e) =>
                        setUploadFile(e.target.files?.[0] || null)
                      }
                    />
                  </label>
                </div>

                <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={uploading}
                    onClick={resetAndClose}
                    className="w-full border-emerald-200/30 bg-white/[0.08] text-white hover:bg-white/[0.16] sm:w-auto"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={!uploadFile || uploading}
                    className="w-full bg-white text-[#032218] shadow-[0_8px_24px_-6px_rgba(255,255,255,0.28)] hover:bg-emerald-100 active:bg-emerald-200 sm:w-auto"
                  >
                    {uploading ? (
                      <GlobalLoader
                        mode="inline"
                        size="sm"
                        color="#032218"
                        message="Uploading & Profiling..."
                      />
                    ) : (
                      "Upload Dataset"
                    )}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </ExpandableScreenContent>
    </ExpandableScreen>
  );
}

export default UploadDatasetModal;
