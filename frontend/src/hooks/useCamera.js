import { useCallback, useEffect, useRef, useState } from "react";

/**
 * In-app camera (PRD §6.2). States: idle → starting → ready, or denied /
 * unavailable when the browser refuses or has no camera at all.
 */
export function useCamera({ active = true } = {}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState("idle");

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("unavailable");
      return;
    }
    setStatus("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setStatus("ready");
    } catch (error) {
      const denied = error?.name === "NotAllowedError" || error?.name === "SecurityError";
      setStatus(denied ? "denied" : "unavailable");
    }
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    start();
    return () => stop();
  }, [active, start, stop]);

  const capture = useCallback(
    () =>
      new Promise((resolve, reject) => {
        const video = videoRef.current;
        if (!video || !video.videoWidth) {
          reject(new Error("The camera is not ready yet."));
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) =>
            blob
              ? resolve(new File([blob], "photo.jpg", { type: "image/jpeg" }))
              : reject(new Error("The photo could not be captured. Try again.")),
          "image/jpeg",
          0.9,
        );
      }),
    [],
  );

  return { videoRef, status, start, stop, capture };
}
