import { Clock, FileText, Film } from "lucide-react";
import { useState } from "react";

import type { AcademyVideoSpec } from "@/data/academyData";

interface VideoTutorialPlayerProps {
  video: AcademyVideoSpec;
}

export function VideoTutorialPlayer({ video }: VideoTutorialPlayerProps) {
  const [showTranscript, setShowTranscript] = useState(false);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">{video.title}</h3>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5">
            {video.module}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {video.duration}
          </span>
        </div>
      </div>

      <p className="text-xs text-slate-300">{video.description}</p>

      {video.videoUrl ? (
        <video
          controls
          preload="metadata"
          className="w-full rounded-xl border border-white/10 bg-black"
          src={video.videoUrl}
        >
          Your browser does not support HTML5 video playback.
        </video>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.055] px-4 py-8 text-center">
          <Film className="h-8 w-8 text-slate-400" />
          <p className="mt-2 text-xs font-semibold text-slate-200">
            Video Tutorial Coming Soon
          </p>
          <p className="mt-1 max-w-md text-[11px] text-slate-400">
            No pre-recorded video asset is bundled for this module yet. Follow
            the step-by-step guide and interactive module tour above, or read
            the transcript below.
          </p>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowTranscript((p) => !p)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:underline"
        >
          <FileText className="h-3.5 w-3.5" />
          {showTranscript ? "Hide Transcript" : "Read Transcript"}
        </button>
        {showTranscript && (
          <p className="mt-2 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-relaxed text-slate-300">
            {video.transcript}
          </p>
        )}
      </div>
    </div>
  );
}
