import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';

import { ScreenContainer } from '@/components/common/ScreenContainer';
import { PaymentStatusView } from '@/components/payment/PaymentStatusView';
import { getPlanById } from '@/constants/plans';

export default function PaymentSuccessScreen() {
  const router = useRouter();
  const { planId, paymentId, orderId } = useLocalSearchParams<{
    planId?: string;
    paymentId?: string;
    orderId?: string;
  }>();

  const plan = getPlanById(planId);

  return (
    <ScreenContainer>
      <PaymentStatusView
        variant="success"
        title="Membership Activated"
        message="Your payment has been verified on the server and your 30-day membership is now active."
        planName={plan?.name || planId}
        paymentId={paymentId}
        orderId={orderId}
        primaryLabel="Go to Dashboard"
        onPrimary={() => router.replace('/(tabs)/home')}
        secondaryLabel="View Transaction History"
        onSecondary={() => router.replace('/(tabs)/history')}
      />
    </ScreenContainer>
  );
}
