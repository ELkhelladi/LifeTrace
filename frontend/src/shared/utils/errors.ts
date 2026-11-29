export function getErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return "Une erreur inattendue est survenue.";
}

export function getAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String(err.code)
      : "";

  const messages: Record<string, string> = {
    "auth/email-already-in-use": "Cette adresse possède déjà un compte.",
    "auth/invalid-email": "Adresse e-mail invalide.",
    "auth/weak-password": "Minimum 6 caractères pour le mot de passe.",
    "auth/invalid-credential": "E-mail ou mot de passe incorrect.",
    "auth/user-not-found": "Aucun compte trouvé pour cette adresse.",
    "auth/wrong-password": "Mot de passe incorrect.",
    "auth/too-many-requests": "Trop de tentatives. Réessayez plus tard.",
    "auth/network-request-failed": "Vérifiez votre connexion Internet.",
  };

  return messages[code] || "Erreur d'authentification.";
}

export function getMicrophoneErrorMessage(err: unknown): string {
  if (err && typeof err === "object" && "name" in err) {
    const name = String(err.name);

    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Accès au microphone refusé. Cliquez sur l'icône à gauche de la barre d'adresse Chrome pour autoriser le microphone, puis réessayez.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "Aucun microphone détecté sur cet appareil. Branchez ou activez un microphone puis réessayez.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Le microphone est déjà utilisé par une autre application ou inaccessible.";
    }
    if (name === "SecurityError") {
      return "L'accès au microphone nécessite une connexion sécurisée (HTTPS ou localhost).";
    }
    if (name === "OverconstrainedError") {
      return "Les paramètres audio demandés ne sont pas compatibles avec votre microphone.";
    }
  }

  return "Impossible d'accéder au microphone dans Chrome.";
}
