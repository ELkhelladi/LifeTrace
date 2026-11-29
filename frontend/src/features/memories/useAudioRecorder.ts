import { useCallback, useEffect, useRef, useState } from "react";
import { getMicrophoneErrorMessage } from "../../shared/utils/errors";
import { getAudioExtension, normalizeMimeType } from "./media.utils";

export type MicPermissionState = "prompt" | "granted" | "denied" | "unknown";

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [micPermission, setMicPermission] =
    useState<MicPermissionState>("unknown");
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreview, setAudioPreview] = useState("");
  const [recorderError, setRecorderError] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopStream = useCallback(() => {
    clearTimer();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      streamRef.current = null;
    }

    setIsRecording(false);
  }, [clearTimer]);

  useEffect(() => {
    if (!navigator.permissions?.query) return;

    let mounted = true;
    let statusRef: PermissionStatus | null = null;

    navigator.permissions
      .query({ name: "microphone" as PermissionName })
      .then((status) => {
        if (!mounted) return;
        statusRef = status;
        setMicPermission(status.state as MicPermissionState);
        status.onchange = () => {
          if (mounted) {
            setMicPermission(status.state as MicPermissionState);
          }
        };
      })
      .catch(() => {
        // Navigateur ou contexte ne supportant pas permissions.query('microphone')
      });

    return () => {
      mounted = false;
      if (statusRef) {
        statusRef.onchange = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();

      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onerror = null;
        recorder.onstop = null;
        recorder.stop();
      }
      recorderRef.current = null;

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => {
          track.onended = null;
          track.stop();
        });
        streamRef.current = null;
      }
    };
  }, [clearTimer]);

  useEffect(() => {
    return () => {
      if (audioPreview) {
        URL.revokeObjectURL(audioPreview);
      }
    };
  }, [audioPreview]);

  const startRecording = useCallback(async () => {
    if (isRecording || isStartingRecording) return;

    setRecorderError("");

    if (!window.isSecureContext) {
      setRecorderError(
        "Le microphone nécessite une page sécurisée (HTTPS ou localhost)."
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setRecorderError(
        "Microphone indisponible dans ce navigateur. Utilisez Google Chrome sur localhost ou HTTPS."
      );
      return;
    }

    if (typeof window.MediaRecorder === "undefined") {
      setRecorderError(
        "L'enregistrement audio (MediaRecorder) n'est pas pris en charge par votre navigateur."
      );
      return;
    }

    if (navigator.permissions?.query) {
      try {
        const status = await navigator.permissions.query({
          name: "microphone" as PermissionName,
        });
        setMicPermission(status.state as MicPermissionState);
        if (status.state === "denied") {
          setRecorderError(
            "L'accès au microphone est bloqué dans Chrome. Cliquez sur l'icône à gauche de la barre d'adresse, autorisez le microphone, puis réessayez."
          );
          return;
        }
      } catch {
        // Poursuivre avec getUserMedia
      }
    }

    setIsStartingRecording(true);

    try {
      const prev = recorderRef.current;
      if (prev && prev.state !== "inactive") {
        prev.ondataavailable = null;
        prev.onerror = null;
        prev.onstop = null;
        prev.stop();
      }
      recorderRef.current = null;
      stopStream();

      setAudioBlob(null);
      setAudioPreview("");
      setRecordingSeconds(0);
      chunksRef.current = [];

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch (constraintErr) {
        if (
          constraintErr instanceof DOMException &&
          constraintErr.name === "OverconstrainedError"
        ) {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } else {
          throw constraintErr;
        }
      }

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error("Aucun microphone actif détecté.");
      }

      streamRef.current = stream;
      setMicPermission("granted");

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
        "audio/ogg",
      ];

      const preferredMimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      let recorder: MediaRecorder;
      try {
        recorder = preferredMimeType
          ? new MediaRecorder(stream, { mimeType: preferredMimeType })
          : new MediaRecorder(stream);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      recorderRef.current = recorder;

      audioTracks[0].onended = () => {
        if (recorderRef.current && recorderRef.current.state === "recording") {
          setRecorderError(
            "Le microphone a été déconnecté pendant l'enregistrement."
          );
          recorderRef.current.stop();
        }
      };

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setRecorderError("Erreur pendant l'enregistrement audio.");
        recorderRef.current = null;
        stopStream();
      };

      recorder.onstop = () => {
        const rawMime =
          recorder.mimeType || preferredMimeType || "audio/webm";
        const cleanMime = normalizeMimeType(rawMime) || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: cleanMime });

        chunksRef.current = [];
        recorderRef.current = null;
        stopStream();

        if (blob.size <= 0) {
          setRecorderError(
            "L'enregistrement est vide. Parlez plus longtemps ou vérifiez votre microphone."
          );
          return;
        }

        setAudioBlob(blob);
        setAudioPreview(URL.createObjectURL(blob));
      };

      recorder.start(250);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setMicPermission("denied");
      }
      setRecorderError(
        err instanceof Error && !(err instanceof DOMException) && err.message
          ? err.message
          : getMicrophoneErrorMessage(err)
      );
      stopStream();
    } finally {
      setIsStartingRecording(false);
    }
  }, [isRecording, isStartingRecording, stopStream]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (recorder && recorder.state === "recording") {
      try {
        recorder.requestData();
      } catch {
        // requestData optionnel avant stop
      }
      recorder.stop();
    } else {
      stopStream();
    }
  }, [stopStream]);

  const cancelRecording = useCallback(() => {
    const recorder = recorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      recorder.stop();
    }
    recorderRef.current = null;

    stopStream();

    setAudioPreview("");
    setAudioBlob(null);
    setRecorderError("");
    setRecordingSeconds(0);
    chunksRef.current = [];
  }, [stopStream]);

  const buildRecordedFile = useCallback((): File | null => {
    if (!audioBlob) return null;
    const cleanMime = normalizeMimeType(audioBlob.type) || "audio/webm";
    const extension = getAudioExtension(cleanMime);

    return new File([audioBlob], `audio_${Date.now()}.${extension}`, {
      type: cleanMime,
    });
  }, [audioBlob]);

  return {
    isRecording,
    isStartingRecording,
    micPermission,
    recordingSeconds,
    audioBlob,
    audioPreview,
    recorderError,
    setRecorderError,
    startRecording,
    stopRecording,
    cancelRecording,
    buildRecordedFile,
  };
}
