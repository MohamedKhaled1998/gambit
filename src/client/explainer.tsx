import { useEffect, useRef, useState } from "react";
import { explainerAudioUrl, explainerVideoUrl } from "../shared/media";
import type { CaptionCue, ExplainerView } from "../shared/types";
import { useI18n } from "./i18n";

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function activeCaption(cues: readonly CaptionCue[], timeSeconds: number, durationSeconds: number): string {
  const cue =
    cues.find((c) => timeSeconds >= c.startSeconds && timeSeconds < c.endSeconds) ??
    (timeSeconds >= durationSeconds && cues.length > 0 ? cues[cues.length - 1] : null);
  return cue?.text ?? "";
}

/** Drift under this is left alone: the clock this player is given ticks only four times a second. */
const DRIFT_IGNORE_S = 0.3;
/** Drift over this is corrected with a seek; between the two, the playback rate is nudged. A phone stalls on every seek, so seeking on small drift makes the video stutter. */
const DRIFT_SEEK_S = 1.5;

/** Keeps a media element near `target` seconds: rate nudges for small drift, a seek for large drift, and nothing while it is still seeking or buffering. */
function followClock(el: HTMLMediaElement, target: number, seekAt = DRIFT_SEEK_S): void {
  if (el.seeking || el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return;
  const drift = target - el.currentTime;
  if (Math.abs(drift) > seekAt) {
    el.playbackRate = 1;
    try { el.currentTime = target; } catch { /* ignore seek before metadata */ }
  } else if (Math.abs(drift) > DRIFT_IGNORE_S) {
    el.playbackRate = drift > 0 ? 1.08 : 0.92;
  } else if (el.playbackRate !== 1) {
    el.playbackRate = 1;
  }
}

function pastAudioTrackEnd(a: HTMLAudioElement, targetSeconds: number): boolean {
  const dur = Number.isFinite(a.duration) ? a.duration : Infinity;
  return targetSeconds >= dur - 0.05 || (a.ended && targetSeconds >= a.currentTime - 0.05);
}

export interface ExplainerPlayerProps {
  matchName: string;
  explainer: ExplainerView;
  mode: "intro" | "replay";
  /** Server timestamp when first-play intro started (intro mode). */
  startedAt?: number;
  /** Current synchronized server timestamp (intro mode). */
  now?: number;
  /** True while the Host has paused the game. */
  paused?: boolean;
  /** Whether this device plays the explainer voiceover aloud in intro mode (or starts unmuted in replay mode). */
  audible: boolean;
  /** Locale for the voiceover track. */
  locale?: "en" | "ar";
  /** Locale for the captions: the device's language, whichever voiceover plays. */
  captionLocale?: "en" | "ar";
  /** Callback to close on-demand replay (replay mode). */
  onClose?: () => void;
}

/** Synced explainer video + localized voiceover + caption player for first-play intro and on-demand replay. */
export function ExplainerPlayer({
  matchName,
  explainer,
  mode,
  startedAt = 0,
  now = 0,
  paused = false,
  audible,
  locale = "en",
  captionLocale = locale,
  onClose,
}: ExplainerPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [videoError, setVideoError] = useState(false);
  const [audioError, setAudioError] = useState(false);
  // A voiceover track that isn't built yet (Arabic, until its files are generated) falls back to the English track, not silence.
  const [fellBack, setFellBack] = useState(false);
  const trackLocale = fellBack ? "en" : locale;
  const trackFailed = () => {
    if (trackLocale !== "en") setFellBack(true);
    else setAudioError(true);
  };
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // Replay-mode local transport state.
  const [playing, setPlaying] = useState(true);
  const [localTime, setLocalTime] = useState(0);
  const [replayMuted, setReplayMuted] = useState(!audible);

  const cues = explainer.captions[captionLocale] ?? explainer.captions.en;
  const { t } = useI18n();
  const duration = Math.max(1, explainer.durationSeconds);

  const syncedTime = mode === "intro" ? Math.max(0, Math.min(duration, (now - startedAt) / 1000)) : localTime;
  const isMuted = mode === "intro" ? !audible : replayMuted;
  const shouldPlay = !paused && (mode === "intro" ? syncedTime < duration : playing);

  // Sync replay mute state when the viewer's audible/in-person routing changes.
  useEffect(() => {
    setReplayMuted(!audible);
  }, [audible]);

  // Reset asset error state and transport when the video, locale, or mode changes.
  useEffect(() => {
    setVideoError(false);
    setAudioError(false);
    setFellBack(false);
    setAutoplayBlocked(false);
    setLocalTime(0);
    setPlaying(true);
    audioRef.current?.load();
  }, [explainer.video, locale, mode]);

  // Cleanup <video> whenever it unmounts, changes asset, or swaps to placeholder.
  useEffect(() => {
    const v = videoRef.current;
    return () => {
      if (v) {
        v.pause();
        v.removeAttribute("src");
        v.load();
      }
    };
  }, [videoError, explainer.video]);

  // Cleanup <audio> whenever it unmounts or swaps asset/locale.
  useEffect(() => {
    const a = audioRef.current;
    return () => {
      if (a) {
        a.pause();
        a.src = "";
        a.load();
      }
    };
  }, [explainer.video, trackLocale]);

  // Fallback timer in replay mode when the MP4 asset is not rendered yet.
  useEffect(() => {
    if (mode !== "replay" || !videoError || !playing || paused) return;
    const stepMs = 100;
    const id = setInterval(() => {
      setLocalTime((prev) => {
        const next = prev + stepMs / 1000;
        if (next >= duration) {
          setPlaying(false);
          return duration;
        }
        return next;
      });
    }, stepMs);
    return () => clearInterval(id);
  }, [mode, videoError, playing, paused, duration]);

  // Keep <video> and <audio> synced to clock (intro) or local transport (replay).
  useEffect(() => {
    const v = videoRef.current;
    const a = audioRef.current;

    if (v && !videoError) {
      if (mode === "intro" && shouldPlay) followClock(v, syncedTime);
      if (shouldPlay) {
        if (v.paused) void v.play().catch(() => {});
      } else if (!v.paused) {
        v.pause();
      }
    }

    if (a && !audioError) {
      a.muted = isMuted;
      const target = mode === "intro" ? syncedTime : (v && !videoError ? v.currentTime : localTime);
      if (pastAudioTrackEnd(a, target)) {
        if (!a.paused) a.pause();
        return;
      }
      // The voice follows the video in replay (seek at once, the scrubber moved it) and the shared clock in the intro.
      if (mode === "replay") {
        if (Math.abs(a.currentTime - target) > 0.35) {
          try { a.currentTime = target; } catch { /* ignore seek before metadata */ }
        }
      } else if (shouldPlay) followClock(a, target, 0.75);
      if (shouldPlay && !isMuted) {
        if (a.paused && !autoplayBlocked) {
          void a.play()
            .then(() => setAutoplayBlocked(false))
            .catch(() => setAutoplayBlocked(true));
        }
      } else if (!a.paused) {
        a.pause();
      }
    }
  }, [mode, syncedTime, localTime, shouldPlay, isMuted, videoError, audioError, autoplayBlocked]);

  const seekTo = (t: number) => {
    const clamped = Math.max(0, Math.min(duration, t));
    setLocalTime(clamped);
    const v = videoRef.current;
    const a = audioRef.current;
    if (v && !videoError) {
      try { v.currentTime = clamped; } catch { /* ignore */ }
    }
    if (a && !audioError) {
      try { a.currentTime = Math.min(clamped, Number.isFinite(a.duration) ? a.duration : clamped); } catch { /* ignore */ }
    }
  };

  const tryPlayAudioFromGesture = (atTime: number) => {
    const a = audioRef.current;
    if (!a || audioError || pastAudioTrackEnd(a, atTime)) return;
    a.muted = false;
    try { a.currentTime = atTime; } catch { /* ignore */ }
    void a.play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => setAutoplayBlocked(true));
  };

  const togglePlay = () => {
    const v = videoRef.current;
    const atEnd = (v && !videoError && v.ended) || localTime >= duration;
    const nextTime = atEnd ? 0 : localTime;
    if (atEnd) seekTo(0);
    const nextPlaying = !playing;
    setPlaying(nextPlaying);
    if (nextPlaying && !paused && !isMuted) tryPlayAudioFromGesture(nextTime);
  };

  const unmuteVoiceover = () => {
    setReplayMuted(false);
    tryPlayAudioFromGesture(syncedTime);
  };

  const captionText = activeCaption(cues, syncedTime, duration);
  const pct = Math.max(0, Math.min(100, (syncedTime / duration) * 100));

  return (
    <div className="explainer">
      <div className="explainer-stage">
        {!videoError ? (
          <video
            ref={videoRef}
            className="explainer-video"
            src={explainerVideoUrl(explainer.video)}
            muted
            playsInline
            preload="auto"
            onTimeUpdate={() => {
              if (mode === "replay" && videoRef.current) setLocalTime(videoRef.current.currentTime);
            }}
            onEnded={() => {
              if (mode === "replay") setPlaying(false);
            }}
            onError={() => setVideoError(true)}
          />
        ) : (
          <div className="explainer-placeholder" aria-label={t("explainer.stage", { name: matchName })}>
            <p className="kicker">{t("explainer.kicker")}</p>
            <h2 className="serif">{matchName}</h2>
            <p className="small muted">{t("explainer.guide", { time: formatTime(syncedTime), total: formatTime(duration) })}</p>
          </div>
        )}

        <audio
          key={`${explainer.video}-${trackLocale}`}
          ref={audioRef}
          preload="auto"
          muted={isMuted}
          onError={trackFailed}
        >
          <source src={explainerAudioUrl(explainer.video, trackLocale, "opus")} type='audio/ogg; codecs="opus"' />
          <source src={explainerAudioUrl(explainer.video, trackLocale, "m4a")} type="audio/mp4" onError={trackFailed} />
        </audio>
      </div>

      {mode === "intro" && (
        <div className="explainer-progress" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </div>
      )}

      {mode === "replay" && (
        <div className="explainer-controls">
          <button
            type="button"
            className="secondary small"
            onClick={togglePlay}
            aria-label={t(playing ? "explainer.pause" : "explainer.play")}
          >
            {t(playing ? "explainer.pauseButton" : "explainer.playButton")}
          </button>
          <input
            type="range"
            className="explainer-scrub"
            aria-label={t("explainer.seek")}
            min={0}
            max={duration}
            step={0.1}
            value={Math.min(duration, syncedTime)}
            onChange={(e) => seekTo(Number(e.target.value))}
          />
          <span className="explainer-time small muted" dir="ltr">{formatTime(syncedTime)} / {formatTime(duration)}</span>
          {!audioError && (
            <button
              type="button"
              className="quiet small"
              onClick={() => {
                if (replayMuted) unmuteVoiceover();
                else setReplayMuted(true);
              }}
              aria-label={t(replayMuted ? "explainer.unmute" : "explainer.mute")}
            >
              {replayMuted ? "🔇" : "🔊"}
            </button>
          )}
        </div>
      )}

      <p className="explainer-caption" role="status" aria-live="polite">{captionText}</p>

      {mode === "intro" && isMuted && (
        <p className="small muted center">{t("explainer.inPerson")}</p>
      )}

      {mode === "intro" && !isMuted && autoplayBlocked && !audioError && (
        <button type="button" className="secondary small explainer-unmute" onClick={unmuteVoiceover}>
          {t("explainer.tapUnmute")}
        </button>
      )}

      {mode === "replay" && onClose && (
        <button type="button" className="secondary explainer-back" onClick={onClose}>
          {t("common.back")}
        </button>
      )}
    </div>
  );
}
