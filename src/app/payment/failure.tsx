import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';

import { ScreenContainer } from '@/components/common/ScreenContainer';
import { PaymentStatusView } from '@/components/payment/PaymentStatusView';
import { getPlanById } from '@/constants/plans';

export default function PaymentFailureScreen() {
  const router = useRouter();
  const { planId, reason, cancelled, orderId } = useLocalSearchParams<{
    planId?: string;
    reason?: string;
    cancelled?: string;
    orderId?: string;
  }>();

  const plan = getPlanById(planId);
  const wasCancelled = cancelled === '1';

  return (
    <ScreenContainer>
      <PaymentStatusView
        variant="failure"
        title={wasCancelled ? 'Payment Cancelled' : 'Payment Failed'}
        message={
          reason ||
          (wasCancelled
            ? 'You closed Razorpay checkout before completing the payment. No subscription changes were made.'
            : 'We could not complete or verify this payment. No charges were activated.')
        }
        planName={plan?.name}
        orderId={orderId || undefined}
        primaryLabel="Try Again"
        onPrimary={() => {
          if (plan?.id) {
            router.replace({
              pathname: '/payment',
              params: { planId: plan.id },
            });
          } else {
            router.replace('/(tabs)/plans');
          }
        }}
        secondaryLabel="Back to Plans"
        onSecondary={() => router.replace('/(tabs)/plans')}
      />
    </ScreenContainer>
  );
}
