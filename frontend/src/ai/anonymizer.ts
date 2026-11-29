
export interface AnonymizationResult {
  text: string;
  replacements: Map<string, string>;
}

export function anonymizeText(
  input: string
): AnonymizationResult {
  let text = input;
  const replacements = new Map<string, string>();

  function replaceValue(
    value: string,
    type: string
  ) {
    const token = `[${type}_${replacements.size + 1}]`;

    replacements.set(token, value);
    text = text.replaceAll(value, token);
  }

  // Emails
  const emails = text.match(
    /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
  ) ?? [];

  for (const email of new Set(emails)) {
    replaceValue(email, "EMAIL");
  }

  // Montants
  const amounts = text.match(
    /\b\d+(?:[.,]\d{1,2})?\s?(?:€|MAD|DH|USD)\b/gi
  ) ?? [];

  for (const amount of new Set(amounts)) {
    replaceValue(amount, "MONTANT");
  }

  // Numéros de téléphone simples
  const phones = text.match(
    /(?:\+?\d[\d\s().-]{7,}\d)/g
  ) ?? [];

  for (const phone of new Set(phones)) {
    if (phone.replace(/\D/g, "").length >= 9) {
      replaceValue(phone, "TELEPHONE");
    }
  }

  return {
    text,
    replacements
  };
}

export function restoreText(
  input: string,
  replacements: Map<string, string>
): string {
  let result = input;

  for (const [token, value] of replacements) {
    result = result.replaceAll(token, value);
  }

  return result;
}
