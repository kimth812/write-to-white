export interface PrivacyCheckResult {
  hasPersonalInfo: boolean;
  reason?: 'phone' | 'name' | 'school' | 'address' | 'email';
  message?: string;
}

const PRIVACY_WARNING_MESSAGE =
  'Please do not write your real name, school, phone number, or address. Rewrite without them.';

export function detectPersonalInfo(text: string): PrivacyCheckResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { hasPersonalInfo: false };
  }

  // 1. Phone numbers (Korean & international formats, or 7+ consecutive digits)
  const phoneRegex =
    /(?:\b01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}\b|\b\d{2,3}[-.\s]\d{3,4}[-.\s]\d{4}\b|\b\d{7,}\b|phone\s*number|call\s*me\s*at)/i;
  if (phoneRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'phone',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  // 2. Email addresses
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
  if (emailRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'email',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  // 3. School keywords (English & Korean)
  const schoolRegex =
    /\b(elementary\s*school|middle\s*school|high\s*school|my\s*school|go\s*to\s+[a-z\s]*school)\b|초등학교|중학교|고등학교/i;
  if (schoolRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'school',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  // 4. Address patterns
  const addressRegex =
    /\b(my\s*address|address\s*is|live\s*(?:at|on)\s+\d+|apartment\s*\d+|apt\.?\s*\d+|\d+\s+(?:street|st|road|rd|avenue|ave|gil|ro)\b)/i;
  if (addressRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'address',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  // 5. Real name disclosure (e.g. "My name is Kim Minjun", or Hangul text)
  const namePhraseRegex = /\b(my\s*name\s*is|my\s*real\s*name)\b/i;
  if (namePhraseRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'name',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  // Korean characters in the English spell box (likely real name, school, or address)
  const hangulRegex = /[\uAC00-\uD7A3]/;
  if (hangulRegex.test(trimmed)) {
    return {
      hasPersonalInfo: true,
      reason: 'name',
      message: PRIVACY_WARNING_MESSAGE,
    };
  }

  return { hasPersonalInfo: false };
}
