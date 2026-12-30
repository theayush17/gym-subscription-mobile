import React, { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { isValidPassword } from '@/utils/validation';

type ChangePasswordModalProps = {
  visible: boolean;
  saving: boolean;
  onClose: () => void;
  onSubmit: (currentPassword: string, newPassword: string) => Promise<void>;
};

export function ChangePasswordModal({
  visible,
  saving,
  onClose,
  onSubmit,
}: ChangePasswordModalProps) {
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <ChangePasswordModalBody
        saving={saving}
        onClose={onClose}
        onSubmit={onSubmit}
      />
    </Modal>
  );
}

function ChangePasswordModalBody({
  saving,
  onClose,
  onSubmit,
}: Omit<ChangePasswordModalProps, 'visible'>) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSave = () => {
    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (!isValidPassword(newPassword)) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setError('');
    void onSubmit(currentPassword, newPassword);
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.title}>Change Password</Text>
        <Text style={styles.subtitle}>
          Verify your current password before setting a new password.
        </Text>

        <AppInput
          label="Current Password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Current password"
          secureTextEntry
          autoComplete="password"
        />
        <AppInput
          label="New Password"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Minimum 6 characters"
          secureTextEntry
          autoComplete="password"
        />
        <AppInput
          label="Confirm New Password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Repeat new password"
          secureTextEntry
          autoComplete="password"
          error={error}
        />

        <View style={styles.actions}>
          <AppButton
            title="Cancel"
            onPress={onClose}
            variant="secondary"
            disabled={saving}
            style={styles.halfBtn}
          />
          <AppButton
            title="Update"
            onPress={handleSave}
            loading={saving}
            style={styles.halfBtn}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  title: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  subtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  halfBtn: {
    flex: 1,
  },
});
