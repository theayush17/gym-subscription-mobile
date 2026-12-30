import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { formatCurrencyINR, getPlanById } from '@/constants/plans';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import {
  createAndSendUnsubscribeOtp,
  fetchUserTransactions,
  verifyUnsubscribeOtpAndCancel,
} from '@/services/firestore';
import type { TransactionRecord } from '@/types/models';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { isValidOtp } from '@/utils/validation';

export default function HistoryScreen() {
  const router = useRouter();
  const { user, profile, subscriptionState, refreshProfile } = useAuth();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorText, setErrorText] = useState('');

  // Unsubscribe OTP modal flow
  const [showWarnModal, setShowWarnModal] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [simulatedOtpNote, setSimulatedOtpNote] = useState('');
  const [processingUnsub, setProcessingUnsub] = useState(false);

  const uid = user?.uid;

  const loadHistory = useCallback(async () => {
    if (!uid) return;
    setErrorText('');
    try {
      const records = await fetchUserTransactions(uid);
      setTransactions(records);
    } catch (error) {
      setErrorText(
        getFriendlyErrorMessage(error, 'Could not load transaction history.')
      );
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    if (!uid) {
      return;
    }

    let cancelled = false;
    const run = async () => {
      try {
        const records = await fetchUserTransactions(uid);
        if (cancelled) return;
        setTransactions(records);
        setErrorText('');
      } catch (error) {
        if (cancelled) return;
        setErrorText(
          getFriendlyErrorMessage(error, 'Could not load transaction history.')
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadHistory();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSendOtp = async () => {
    if (!user?.uid || !user?.email) {
      Alert.alert('Session Error', 'Please sign in again before cancelling.');
      return;
    }

    setProcessingUnsub(true);
    try {
      const result = await createAndSendUnsubscribeOtp(user.uid, user.email);
      setSimulatedOtpNote(
        result.simulated && result.otp
          ? `SMTP is not configured on backend. Test OTP: ${result.otp}`
          : ''
      );
      setShowWarnModal(false);
      setOtpInput('');
      setShowOtpModal(true);
    } catch (error) {
      Alert.alert(
        'OTP Failed',
        getFriendlyErrorMessage(error, 'Could not send verification code.')
      );
    } finally {
      setProcessingUnsub(false);
    }
  };

  const handleVerifyAndCancel = async () => {
    if (!user?.uid || !user?.email) return;
    if (!isValidOtp(otpInput)) {
      Alert.alert('Invalid Code', 'Enter the 6-digit verification code.');
      return;
    }

    setProcessingUnsub(true);
    try {
      await verifyUnsubscribeOtpAndCancel(user.uid, user.email, otpInput);
      setShowOtpModal(false);
      await refreshProfile();
      Alert.alert(
        'Subscription Cancelled',
        'Your membership has been cancelled.'
      );
      router.replace('/(tabs)/plans');
    } catch (error) {
      Alert.alert(
        'Verification Failed',
        getFriendlyErrorMessage(error, 'Could not verify OTP code.')
      );
    } finally {
      setProcessingUnsub(false);
    }
  };

  if (loading) {
    return <LoadingOverlay label="Loading transaction history..." />;
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.overline}>Billing</Text>
          <Text style={styles.title}>Transactions</Text>
          <Text style={styles.subtitle}>Last 60 days of membership payments.</Text>
        </View>
      </View>

      {subscriptionState === 'active' ? (
        <Card style={styles.unsubCard}>
          <View style={styles.unsubRow}>
            <View style={styles.unsubInfo}>
              <Text style={styles.unsubTitle}>
                Active Membership {profile?.subscription?.autoPay ? '• AutoPay On' : '• Manual'}
              </Text>
              <Text style={styles.unsubDesc}>
                {profile?.subscription?.autoPay
                  ? 'AutoPay is active. You can cancel AutoPay from Plans or Member Hub.'
                  : 'Need to cancel? Requires 6-digit email OTP verification.'}
              </Text>
            </View>
            <AppButton
              title="Unsubscribe"
              onPress={() => setShowWarnModal(true)}
              variant="danger"
              style={styles.unsubBtn}
            />
          </View>
        </Card>
      ) : null}

      {errorText ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Unable to Load History"
          message={errorText}
          actionLabel="Retry"
          onAction={() => void loadHistory()}
        />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No Transactions Yet"
          message="Your verified Razorpay membership payments will appear here."
          actionLabel="View Plans"
          onAction={() => router.push('/(tabs)/plans')}
        />
      ) : (
        <View style={styles.list}>
          {transactions.map((txn) => {
            const plan = getPlanById(txn.planId);
            const dateLabel = txn.createdAt
              ? new Date(txn.createdAt).toLocaleString()
              : '—';
            const isSuccess =
              txn.status?.toLowerCase() === 'success' ||
              txn.status?.toLowerCase() === 'active';

            return (
              <Card key={txn.id} style={styles.txnCard}>
                <View style={styles.txnTop}>
                  <View style={styles.txnPlanWrap}>
                    <Text style={styles.txnPlanName}>
                      {plan?.name || txn.planId || 'Membership Plan'}
                    </Text>
                    <Text style={styles.txnDate}>{dateLabel}</Text>
                  </View>
                  <View style={styles.txnRight}>
                    <Text style={styles.txnAmount}>
                      {formatCurrencyINR(txn.amount)}
                    </Text>
                    <View style={styles.txnBadges}>
                      {txn.autoPay ? <Badge label="AutoPay" tone="accent" /> : null}
                      <Badge
                        label={txn.status || 'unknown'}
                        tone={isSuccess ? 'success' : 'neutral'}
                      />
                    </View>
                  </View>
                </View>

                <View style={styles.txnMeta}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Transaction ID</Text>
                    <Text style={[styles.metaVal, Typography.mono]} selectable>
                      {txn.id}
                    </Text>
                  </View>
                  {txn.paymentId ? (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Razorpay Payment ID</Text>
                      <Text style={[styles.metaVal, Typography.mono]} selectable>
                        {txn.paymentId}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Unsubscribe Warning Modal */}
      <Modal
        visible={showWarnModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!processingUnsub) setShowWarnModal(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.warnIconCircle}>
              <Ionicons name="warning" size={28} color={Colors.danger} />
            </View>
            <Text style={styles.modalTitle}>Cancel Subscription?</Text>
            <Text style={styles.modalDesc}>
              You will immediately lose access to all workouts, diet plans, and tips. No refunds are issued for the remaining cycle.
            </Text>
            <View style={styles.modalActions}>
              <AppButton
                title="Confirm & Send OTP"
                onPress={() => void handleSendOtp()}
                variant="danger"
                loading={processingUnsub}
              />
              <AppButton
                title="Keep My Plan"
                onPress={() => setShowWarnModal(false)}
                variant="secondary"
                disabled={processingUnsub}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* OTP Verification Modal */}
      <Modal
        visible={showOtpModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!processingUnsub) setShowOtpModal(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Enter Verification Code</Text>
            <Text style={styles.modalDesc}>
              Enter the 6-digit OTP sent to {user?.email}.
            </Text>

            {simulatedOtpNote ? (
              <View style={styles.simBox}>
                <Text style={styles.simText}>{simulatedOtpNote}</Text>
              </View>
            ) : null}

            <AppInput
              label="6-Digit OTP"
              value={otpInput}
              onChangeText={(text) => setOtpInput(text.replace(/\D/g, ''))}
              placeholder="000000"
              keyboardType="number-pad"
              maxLength={6}
            />

            <View style={styles.modalActions}>
              <AppButton
                title="Verify & Cancel Plan"
                onPress={() => void handleVerifyAndCancel()}
                variant="danger"
                loading={processingUnsub}
                disabled={otpInput.length < 6}
              />
              <AppButton
                title="Close"
                onPress={() => setShowOtpModal(false)}
                variant="secondary"
                disabled={processingUnsub}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: {
    gap: Spacing.xs,
  },
  overline: {
    ...Typography.overline,
    color: Colors.accent,
  },
  title: {
    ...Typography.hero,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.body,
    color: Colors.textSecondary,
  },
  unsubCard: {
    padding: Spacing.md,
  },
  unsubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  unsubInfo: {
    flex: 1,
    gap: 2,
  },
  unsubTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  unsubDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  unsubBtn: {
    minHeight: 40,
    paddingHorizontal: Spacing.md,
  },
  list: {
    gap: Spacing.md,
  },
  txnCard: {
    gap: Spacing.md,
  },
  txnTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  txnPlanWrap: {
    flex: 1,
    gap: 4,
  },
  txnPlanName: {
    ...Typography.h3,
    color: Colors.textPrimary,
  },
  txnDate: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  txnRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  txnBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  txnAmount: {
    ...Typography.h2,
    color: Colors.accent,
  },
  txnMeta: {
    borderTopWidth: 1,
    borderTopColor: Colors.borderSubtle,
    paddingTop: Spacing.sm,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  metaLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  metaVal: {
    ...Typography.caption,
    color: Colors.textSecondary,
    flexShrink: 1,
    textAlign: 'right',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  warnIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.dangerMuted,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    ...Typography.h1,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  modalDesc: {
    ...Typography.body,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  simBox: {
    backgroundColor: Colors.warningMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
  },
  simText: {
    ...Typography.caption,
    color: Colors.warning,
    textAlign: 'center',
  },
  modalActions: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
