import { AppConfig, isLocalhostUrlOnDevice } from '@/constants/config';
import { tryGetFirebaseAuth } from '@/services/firebase';
import type {
  CancelAutopayRequest,
  CreateOrderRequest,
  CreateOrderResponse,
  CreateSubscriptionRequest,
  CreateSubscriptionResponse,
  SendOtpRequest,
  SendOtpResponse,
  SendRemindersRequest,
  SendRemindersResponse,
  UnsubscribeRequest,
  UnsubscribeResponse,
  VerifyPaymentRequest,
  VerifyPaymentResponse,
  VerifySubscriptionRequest,
} from '@/types/models';

const DEFAULT_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const auth = tryGetFirebaseAuth();
    const token = await auth?.currentUser?.getIdToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function postJson<TReq, TRes>(
  path: string,
  body: TReq,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<TRes> {
  if (isLocalhostUrlOnDevice()) {
    throw new ApiError(
      'EXPO_PUBLIC_API_BASE_URL is set to localhost, which is unreachable from an Android device or emulator. Use your deployed URL or your machine LAN IP (e.g., http://192.168.x.x:3000).'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const authHeader = await getAuthHeader();
    const url = `${AppConfig.apiBaseUrl}${path}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeader,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let parsed: Record<string, unknown> = {};
    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        throw new ApiError(
          `Unexpected response from server (HTTP ${response.status}).`,
          response.status
        );
      }
    }

    if (!response.ok) {
      const errorMsg =
        (typeof parsed.error === 'string' && parsed.error) ||
        (typeof parsed.message === 'string' && parsed.message) ||
        `Request failed with status ${response.status}.`;
      throw new ApiError(errorMsg, response.status);
    }

    return parsed as TRes;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Request timed out. Please check your network connection.');
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Unable to reach backend server.'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export function createRazorpayOrder(
  payload: CreateOrderRequest
): Promise<CreateOrderResponse> {
  return postJson<CreateOrderRequest, CreateOrderResponse>('/api/create-order', payload);
}

export function verifyRazorpayPayment(
  payload: VerifyPaymentRequest
): Promise<VerifyPaymentResponse> {
  return postJson<VerifyPaymentRequest, VerifyPaymentResponse>(
    '/api/verify-payment',
    payload
  );
}

export function createRazorpaySubscription(
  payload: CreateSubscriptionRequest
): Promise<CreateSubscriptionResponse> {
  return postJson<CreateSubscriptionRequest, CreateSubscriptionResponse>(
    '/api/create-subscription',
    payload
  );
}

export function verifyRazorpaySubscription(
  payload: VerifySubscriptionRequest
): Promise<VerifyPaymentResponse> {
  return postJson<VerifySubscriptionRequest, VerifyPaymentResponse>(
    '/api/verify-subscription',
    payload
  );
}

export function cancelRazorpayAutopay(
  payload: CancelAutopayRequest
): Promise<VerifyPaymentResponse> {
  return postJson<CancelAutopayRequest, VerifyPaymentResponse>(
    '/api/cancel-autopay',
    payload
  );
}

export function sendOtpEmail(payload: SendOtpRequest): Promise<SendOtpResponse> {
  return postJson<SendOtpRequest, SendOtpResponse>('/api/auth/send-otp', payload);
}

export function sendUnsubscribeEmail(
  payload: UnsubscribeRequest
): Promise<UnsubscribeResponse> {
  return postJson<UnsubscribeRequest, UnsubscribeResponse>(
    '/api/auth/unsubscribe',
    payload
  );
}

export function sendAdminReminders(
  payload: SendRemindersRequest
): Promise<SendRemindersResponse> {
  return postJson<SendRemindersRequest, SendRemindersResponse>(
    '/api/admin/send-reminders',
    payload
  );
}
