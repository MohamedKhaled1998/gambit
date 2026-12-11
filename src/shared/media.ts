/** Base URL for explainer videos and localized voiceover tracks (Workers Static Assets; change this one line for R2). */
export const MEDIA_BASE_URL = "";

export function explainerVideoUrl(video: string): string {
  return `${MEDIA_BASE_URL}/video/${video}.mp4`;
}

export function explainerAudioUrl(video: string, locale: string = "en", ext: "opus" | "m4a" = "opus"): string {
  return `${MEDIA_BASE_URL}/narration/${locale}/${video}.${ext}`;
}
