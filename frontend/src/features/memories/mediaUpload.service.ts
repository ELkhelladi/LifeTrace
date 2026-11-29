import type { MediaMemoryType } from "../../shared/types";
import {
  getFileExtension,
  validateMediaFile,
  type CloudinaryResourceType,
} from "./media.utils";

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "ssaexjlr";
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || "life_trace_upload";

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  resourceType: CloudinaryResourceType;
  format: string;
  bytes: number;
  originalFilename: string;
  mediaType: MediaMemoryType;
  mimeType: string;
}

export async function uploadToCloudinary(
  file: File,
  expectedType?: MediaMemoryType
): Promise<CloudinaryUploadResult> {
  const {
    file: normalizedFile,
    mediaType,
    resourceType,
  } = validateMediaFile(file, expectedType);

  const formData = new FormData();
  formData.append("file", normalizedFile, normalizedFile.name);
  formData.append("upload_preset", UPLOAD_PRESET);

  let response: Response;

  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`,
      {
        method: "POST",
        body: formData,
      }
    );
  } catch {
    throw new Error(
      "Impossible de contacter Cloudinary. Vérifiez votre connexion Internet."
    );
  }

  const rawBody = await response.text();
  let data: {
    secure_url?: string;
    public_id?: string;
    resource_type?: CloudinaryResourceType;
    format?: string;
    bytes?: number;
    original_filename?: string;
    error?: { message?: string };
  } = {};

  if (rawBody) {
    try {
      data = JSON.parse(rawBody) as typeof data;
    } catch {
      if (!response.ok) {
        throw new Error(`Erreur Cloudinary (${response.status}).`);
      }
    }
  }

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
        `Erreur pendant l'envoi vers Cloudinary (${response.status}).`
    );
  }

  if (!data.secure_url || !data.public_id) {
    throw new Error("Cloudinary n'a pas retourné une URL valide.");
  }

  return {
    url: data.secure_url,
    publicId: data.public_id,
    resourceType: data.resource_type || resourceType,
    format: data.format || getFileExtension(normalizedFile.name),
    bytes:
      typeof data.bytes === "number" ? data.bytes : normalizedFile.size,
    originalFilename: data.original_filename || normalizedFile.name,
    mediaType,
    mimeType: normalizedFile.type,
  };
}
