// A still frame of a site video, for its poster: the browser plays nothing, it seeks a hidden muted <video> to the chosen second
// and draws that frame. JPEG at the video's own size; the crop dialog then fits it to the spot. `src` is the video's own
// same-origin URL (the stored upload or the shipped file): the page's CSP allows no blob: media, and a same-origin frame can be
// read back from the canvas.
export async function captureFrame(src: string, atSeconds: number): Promise<Blob> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("This video could not be opened in the browser. Use an MP4 (H.264) video."));
      video.src = src;
    });
    const at = Math.min(Math.max(0, atSeconds), Math.max(0, video.duration - 0.05));
    await new Promise<void>((resolve, reject) => {
      video.onseeked = () => resolve();
      video.onerror = () => reject(new Error("This frame could not be read. Pick another time."));
      video.currentTime = at;
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) throw new Error("This frame could not be read. Pick another time.");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new Error("This frame could not be read. Pick another time.");
    return blob;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

