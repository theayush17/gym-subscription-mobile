import { NativeModules, Platform } from 'react-native';
import RazorpayCheckout from 'react-native-razorpay';

import { AppConfig, isRazorpayConfigured } from '@/constants/config';
import { Colors } from '@/constants/theme';
import {
  createRazorpayOrder,
  createRazorpaySubscription,
  verifyRazorpayPayment,
  verifyRazorpaySubscription,
} from '@/services/api';
import type {
  Plan,
  RazorpayPaymentError,
  RazorpayPaymentSuccess,
} from '@/types/models';

export type PaymentFlowResult =
  | {
      status: 'success';
      orderId: string;
      paymentId: string;
      planId: string;
      autoPay?: boolean;
    }
  | {
      status: 'cancelled';
      reason: string;
    }
  | {
      status: 'failed';
      reason: string;
      orderId?: string;
    };

const inFlightVerifications = new Set<string>();
const verifiedIds = new Set<string>();

export function isNativeRazorpayAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  const g = globalThis as Record<string, unknown>;
  const hasNewArch =
    g.__turboModuleProxy != null ||
    g.TurboModuleRegistry != null ||
    g.nativeFabricUIManager != null;
  if (hasNewArch) {
    return typeof RazorpayCheckout?.open === 'function';
  }
  return Boolean(NativeModules?.RNRazorpayCheckout);
}

function isCancellationError(err: RazorpayPaymentError): boolean {
  const desc = (err.description || '').toLowerCase();
  const reason = (err.reason || '').toLowerCase();
  return (
    err.code === 0 ||
    err.code === 2 ||
    desc.includes('cancel') ||
    reason.includes('cancel') ||
    reason.includes('dismiss')
  );
}

export async function processPlanPayment({
  plan,
  userId,
  prefill,
  autoPay = false,
}: {
  plan: Plan;
  userId: string;
  prefill: { name?: string; email?: string; contact?: string };
  autoPay?: boolean;
}): Promise<PaymentFlowResult> {
  if (Platform.OS === 'web') {
    return {
      status: 'failed',
      reason: 'Native Razorpay checkout is supported on Android and iOS builds.',
    };
  }

  if (!isRazorpayConfigured()) {
    return {
      status: 'failed',
      reason:
        'Razorpay public key is missing. Set EXPO_PUBLIC_RAZORPAY_KEY_ID in your .env file.',
    };
  }

  if (!isNativeRazorpayAvailable()) {
    return {
      status: 'failed',
      reason:
        'Native Razorpay SDK is not linked in this runtime (Expo Go is not supported). Build and run using the Android development build.',
    };
  }

  if (autoPay) {
    const sub = await createRazorpaySubscription({
      planId: plan.id,
      userId,
    });

    if (!sub?.subscription_id) {
      return {
        status: 'failed',
        reason: 'Server did not return a valid Razorpay subscription ID.',
      };
    }

    let paymentResponse: RazorpayPaymentSuccess;
    try {
      paymentResponse = (await RazorpayCheckout.open({
        key: AppConfig.razorpayKeyId,
        amount: sub.amount,
        currency: sub.currency || 'INR',
        name: 'Gym Trainer',
        description: `${plan.name} (Monthly AutoPay)`,
        subscription_id: sub.subscription_id,
        recurring: true,
        prefill: {
          name: prefill.name || '',
          email: prefill.email || '',
          contact: prefill.contact || '',
        },
        theme: { color: Colors.accent },
        modal: { backdropclose: false, escape: false },
      })) as RazorpayPaymentSuccess;
    } catch (rawError) {
      const rzpErr = (rawError || {}) as RazorpayPaymentError;
      if (isCancellationError(rzpErr)) {
        return {
          status: 'cancelled',
          reason: rzpErr.description || 'AutoPay setup was cancelled.',
        };
      }
      return {
        status: 'failed',
        reason: rzpErr.description || rzpErr.reason || 'AutoPay setup failed.',
        orderId: sub.subscription_id,
      };
    }

    const resolvedSubId =
      paymentResponse.razorpay_subscription_id || sub.subscription_id;
    const paymentId = paymentResponse.razorpay_payment_id;
    const signature = paymentResponse.razorpay_signature;

    if (!resolvedSubId || !paymentId || !signature) {
      return {
        status: 'failed',
        reason: 'Incomplete AutoPay response received from Razorpay.',
        orderId: sub.subscription_id,
      };
    }

    if (inFlightVerifications.has(resolvedSubId) || verifiedIds.has(resolvedSubId)) {
      return {
        status: 'failed',
        reason: 'Verification for this subscription is already completed.',
        orderId: resolvedSubId,
      };
    }

    inFlightVerifications.add(resolvedSubId);
    try {
      const verifyResult = await verifyRazorpaySubscription({
        razorpay_subscription_id: resolvedSubId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
        userId,
        planId: plan.id,
      });

      if (!verifyResult.success) {
        return {
          status: 'failed',
          reason: verifyResult.error || 'Server AutoPay verification failed.',
          orderId: resolvedSubId,
        };
      }

      verifiedIds.add(resolvedSubId);
      return {
        status: 'success',
        orderId: resolvedSubId,
        paymentId,
        planId: plan.id,
        autoPay: true,
      };
    } finally {
      inFlightVerifications.delete(resolvedSubId);
    }
  }

  // One-time order flow
  const order = await createRazorpayOrder({
    amount: plan.numericPrice,
    planId: plan.id,
    userId,
  });

  if (!order?.order_id) {
    return {
      status: 'failed',
      reason: 'Server did not return a valid Razorpay order ID.',
    };
  }

  if (verifiedIds.has(order.order_id)) {
    return {
      status: 'failed',
      reason: 'This payment order has already been processed.',
      orderId: order.order_id,
    };
  }

  let paymentResponse: RazorpayPaymentSuccess;
  try {
    paymentResponse = (await RazorpayCheckout.open({
      key: AppConfig.razorpayKeyId,
      amount: order.amount,
      currency: order.currency || 'INR',
      name: 'Gym Trainer',
      description: `${plan.name} (Monthly)`,
      order_id: order.order_id,
      prefill: {
        name: prefill.name || '',
        email: prefill.email || '',
        contact: prefill.contact || '',
      },
      theme: { color: Colors.accent },
      modal: { backdropclose: false, escape: false },
    })) as RazorpayPaymentSuccess;
  } catch (rawError) {
    const rzpErr = (rawError || {}) as RazorpayPaymentError;
    if (isCancellationError(rzpErr)) {
      return {
        status: 'cancelled',
        reason: rzpErr.description || 'Payment was cancelled before completion.',
      };
    }
    return {
      status: 'failed',
      reason:
        rzpErr.description ||
        rzpErr.reason ||
        'Payment failed in Razorpay checkout.',
      orderId: order.order_id,
    };
  }

  const resolvedOrderId = paymentResponse.razorpay_order_id || order.order_id;
  const paymentId = paymentResponse.razorpay_payment_id;
  const signature = paymentResponse.razorpay_signature;

  if (!resolvedOrderId || !paymentId || !signature) {
    return {
      status: 'failed',
      reason: 'Incomplete payment response received from Razorpay.',
      orderId: order.order_id,
    };
  }

  if (inFlightVerifications.has(resolvedOrderId) || verifiedIds.has(resolvedOrderId)) {
    return {
      status: 'failed',
      reason: 'Verification for this order is already in progress or completed.',
      orderId: resolvedOrderId,
    };
  }

  inFlightVerifications.add(resolvedOrderId);
  try {
    const verifyResult = await verifyRazorpayPayment({
      razorpay_order_id: resolvedOrderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
      userId,
      planId: plan.id,
    });

    if (!verifyResult.success) {
      return {
        status: 'failed',
        reason: verifyResult.error || 'Server payment verification failed.',
        orderId: resolvedOrderId,
      };
    }

    verifiedIds.add(resolvedOrderId);
    return {
      status: 'success',
      orderId: resolvedOrderId,
      paymentId,
      planId: plan.id,
    };
  } finally {
    inFlightVerifications.delete(resolvedOrderId);
  }
}
