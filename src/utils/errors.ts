const FIREBASE_ERROR_MAP: Record<string, string> = {
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled. Contact support.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Check your internet connection.',
  'auth/requires-recent-login': 'Please log out and sign back in before changing your password.',
  'permission-denied': 'You do not have permission to perform this action.',
  unavailable: 'Service temporarily unavailable. Please try again.',
};

export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  if (!error) return fallback;

  if (typeof error === 'object' && error !== null) {
    const maybeCode = 'code' in error ? String((error as { code?: unknown }).code) : '';
    if (maybeCode && FIREBASE_ERROR_MAP[maybeCode]) {
      return FIREBASE_ERROR_MAP[maybeCode];
    }

    if ('name' in error && (error as { name?: string }).name === 'AbortError') {
      return 'Request timed out. Please check your connection and try again.';
    }

    if ('message' in error && typeof (error as { message?: unknown }).message === 'string') {
      const msg = (error as { message: string }).message.trim();
      if (msg) return msg;
    }
  }

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  return fallback;
}
