import type { MediaMemoryType } from "../../shared/types";

export type CloudinaryResourceType = "image" | "raw" | "video";

/**
 * Limites de taille par type de fichier :
 * - image, pdf, audio : 10 Mo (conserve la limite historique de 10 Mo et respecte le plafond gratuit Cloudinary pour image/raw).
 * - video (MP4/MOV) : 50 Mo (justification technique : les clips MP4/MOV mobiles dépassent fréquemment 10 Mo ;
 *   Cloudinary autorise jusqu'à 100 Mo en resource_type "video" sur le plan gratuit).
 */
export const MAX_FILE_SIZES: Record<MediaMemoryType, number> = {
  image: 10 * 1024 * 1024, // 10 Mo
  pdf: 10 * 1024 * 1024,   // 10 Mo
  audio: 10 * 1024 * 1024, // 10 Mo
  video: 50 * 1024 * 1024, // 50 Mo (justifié pour MP4/MOV)
};

const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "gif",
  "webp",
  "bmp",
  "svg",
  "avif",
]);

const PDF_EXTENSIONS = new Set(["pdf"]);

const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "oga",
  "opus",
  "m4a",
  "aac",
  "flac",
  "weba",
  "webm",
]);

const VIDEO_EXTENSIONS = new Set(["mp4", "mov"]);

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/bmp",
  "image/svg+xml",
  "image/avif",
]);

const AUDIO_MIME_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
  "audio/opus",
  "audio/webm",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/aac",
  "audio/flac",
  "audio/x-flac",
  "application/ogg",
]);

const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/x-quicktime",
]);

const EXTENSION_MIME_FALLBACKS: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  avif: "image/avif",
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/opus",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  weba: "audio/webm",
  webm: "audio/webm",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

export interface ValidatedMediaFile {
  file: File;
  mediaType: MediaMemoryType;
  resourceType: CloudinaryResourceType;
}

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() || "" : "";
}

export function normalizeMimeType(mimeType: string): string {
  return mimeType.split(";")[0].trim().toLowerCase();
}

export function getAudioExtension(mimeType: string): string {
  const mime = normalizeMimeType(mimeType);
  if (mime.includes("mp4") || mime.includes("m4a")) return "m4a";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("ogg") || mime.includes("opus")) return "ogg";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("aac")) return "aac";
  if (mime.includes("flac")) return "flac";
  return "webm";
}

export function detectMediaType(
  file: File,
  expectedType?: MediaMemoryType
): MediaMemoryType | null {
  const ext = getFileExtension(file.name);
  const mime = normalizeMimeType(file.type);

  if (expectedType === "audio") {
    if (
      AUDIO_EXTENSIONS.has(ext) ||
      AUDIO_MIME_TYPES.has(mime) ||
      mime.startsWith("audio/")
    ) {
      return "audio";
    }
    return null;
  }

  if (expectedType === "video") {
    if (VIDEO_EXTENSIONS.has(ext) || VIDEO_MIME_TYPES.has(mime)) {
      return "video";
    }
    return null;
  }

  if (expectedType === "pdf") {
    if (PDF_EXTENSIONS.has(ext) || mime === "application/pdf") {
      return "pdf";
    }
    return null;
  }

  if (expectedType === "image") {
    if (
      IMAGE_EXTENSIONS.has(ext) ||
      IMAGE_MIME_TYPES.has(mime) ||
      mime.startsWith("image/")
    ) {
      return "image";
    }
    return null;
  }

  if (PDF_EXTENSIONS.has(ext) || mime === "application/pdf") {
    return "pdf";
  }

  if (IMAGE_EXTENSIONS.has(ext)) {
    return "image";
  }

  if (ext === "webm") {
    if (mime.startsWith("audio/") || mime === "") {
      return "audio";
    }
    return null;
  }

  if (AUDIO_EXTENSIONS.has(ext)) {
    return "audio";
  }

  if (VIDEO_EXTENSIONS.has(ext)) {
    return "video";
  }

  if (IMAGE_MIME_TYPES.has(mime) || mime.startsWith("image/")) {
    return "image";
  }

  if (AUDIO_MIME_TYPES.has(mime) || mime.startsWith("audio/")) {
    return "audio";
  }

  if (VIDEO_MIME_TYPES.has(mime)) {
    return "video";
  }

  return null;
}

export function getCloudinaryResourceType(
  mediaType: MediaMemoryType
): CloudinaryResourceType {
  switch (mediaType) {
    case "image":
      return "image";
    case "pdf":
      return "raw";
    case "audio":
    case "video":
      return "video";
  }
}

export function normalizeFileForUpload(
  file: File,
  mediaType: MediaMemoryType
): File {
  const ext = getFileExtension(file.name);
  const cleanMime = normalizeMimeType(file.type);
  const targetMime =
    cleanMime && cleanMime !== "application/octet-stream"
      ? cleanMime
      : EXTENSION_MIME_FALLBACKS[ext] ||
        (mediaType === "pdf"
          ? "application/pdf"
          : mediaType === "audio"
            ? "audio/webm"
            : mediaType === "video"
              ? "video/mp4"
              : "image/jpeg");

  if (file.type === targetMime) {
    return file;
  }

  return new File([file], file.name, {
    type: targetMime,
    lastModified: file.lastModified,
  });
}

export function validateMediaFile(
  file: File,
  expectedType?: MediaMemoryType
): ValidatedMediaFile {
  if (!file || file.size <= 0) {
    throw new Error("Le fichier sélectionné est vide.");
  }

  const mediaType = detectMediaType(file, expectedType);

  if (!mediaType) {
    if (expectedType === "audio") {
      throw new Error(
        "Format audio non pris en charge. Utilisez MP3, WAV, M4A, OGG, AAC, FLAC ou WEBM."
      );
    }

    if (expectedType === "video") {
      throw new Error(
        "Format vidéo non pris en charge. Utilisez une vidéo MP4 ou MOV."
      );
    }

    if (expectedType === "pdf") {
      throw new Error("Veuillez sélectionner un fichier PDF valide.");
    }

    if (expectedType === "image") {
      throw new Error(
        "Format d'image non pris en charge. Utilisez JPG, PNG, GIF, WEBP ou AVIF."
      );
    }

    throw new Error(
      "Format non autorisé. Formats acceptés : images, PDF, audio (MP3, WAV, M4A, OGG, AAC, FLAC, WEBM) et vidéo (MP4, MOV)."
    );
  }

  const maxSize = MAX_FILE_SIZES[mediaType];

  if (file.size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    throw new Error(
      `Fichier trop volumineux. Taille maximale autorisée : ${maxMb} Mo.`
    );
  }

  const normalizedFile = normalizeFileForUpload(file, mediaType);

  return {
    file: normalizedFile,
    mediaType,
    resourceType: getCloudinaryResourceType(mediaType),
  };
}

export interface VideoSource {
  src: string;
  type?: string;
}

export function getChromeVideoSources(
  url: string,
  format?: string
): VideoSource[] {
  const lowerFormat = (format || "").toLowerCase();
  const isMov = lowerFormat === "mov" || /\.mov(\?|$)/i.test(url);

  if (!isMov) {
    return [
      { src: url, type: "video/mp4" },
      { src: url },
    ];
  }

  const sources: VideoSource[] = [];
  const uploadMarker = "/video/upload/";

  if (url.includes(uploadMarker) && !url.includes("/f_mp4")) {
    const mp4Url = url
      .replace(uploadMarker, `${uploadMarker}f_mp4/`)
      .replace(/\.mov(\?.*)?$/i, ".mp4$1");

    sources.push({ src: mp4Url, type: "video/mp4" });
  }

  sources.push({ src: url, type: "video/quicktime" });
  sources.push({ src: url });

  return sources;
}
