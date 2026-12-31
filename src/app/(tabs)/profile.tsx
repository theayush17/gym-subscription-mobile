import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Avatar } from '@/components/common/Avatar';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { ChangePasswordModal } from '@/components/profile/ChangePasswordModal';
import {
  EditMetricModal,
  type EditableProfileField,
} from '@/components/profile/EditMetricModal';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';
import {
  changeUserPassword,
  logoutUser,
  sendPasswordReset,
} from '@/services/auth';
import { updateUserMetrics, updateUserProfilePhoto } from '@/services/firestore';
import { calculateBmi, getBmiCategory, getBmiCategoryLabel } from '@/utils/bmi';
import { getFriendlyErrorMessage } from '@/utils/errors';
import { pickAndCompressProfilePhoto } from '@/utils/profilePhoto';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, isAdmin, refreshProfile, patchProfileLocal } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);

  const [editingField, setEditingField] = useState<EditableProfileField | null>(
    null
  );
  const [savingMetric, setSavingMetric] = useState(false);

  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  const weight = profile?.weight || 0;
  const height = profile?.height || 0;
  const bmiValue = weight && height ? calculateBmi(weight, height) : profile?.bmi || 0;
  const bmiCategory = bmiValue
    ? profile?.bmiCategory || getBmiCategory(bmiValue)
    : undefined;

  const displayName = profile?.name || user?.email?.split('@')[0] || 'Member';
  const email = profile?.email || user?.email || 'No email';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveMetric = async (
    field: EditableProfileField,
    parsedValue: string | number
  ) => {
    if (!user?.uid) return;
    setSavingMetric(true);
    try {
      await updateUserMetrics(user.uid, profile, {
        [field]: parsedValue,
      });
      void refreshProfile(true);
      setEditingField(null);
    } catch (error) {
      Alert.alert(
        'Update Failed',
        getFriendlyErrorMessage(error, 'Could not update profile.')
      );
    } finally {
      setSavingMetric(false);
    }
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ) => {
    setSavingPassword(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setPasswordModalOpen(false);
      Alert.alert('Password Updated', 'Your password has been changed.');
    } catch (error) {
      Alert.alert(
        'Password Error',
        getFriendlyErrorMessage(error, 'Failed to change password.')
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setSendingReset(true);
    try {
      await sendPasswordReset(user.email);
      Alert.alert(
        'Reset Email Sent',
        `A password reset link has been sent to ${user.email}.`
      );
    } catch (error) {
      Alert.alert(
        'Reset Failed',
        getFriendlyErrorMessage(error, 'Could not send reset email.')
      );
    } finally {
      setSendingReset(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await logoutUser();
          } catch (error) {
            Alert.alert(
              'Logout Error',
              getFriendlyErrorMessage(error, 'Could not log out.')
            );
          }
        },
      },
    ]);
  };

  const handleChangePhoto = async () => {
    if (!user?.uid || updatingPhoto) return;
    setUpdatingPhoto(true);
    try {
      const dataUrl = await pickAndCompressProfilePhoto();
      if (!dataUrl) return;
      patchProfileLocal((prev) =>
        prev ? { ...prev, photoUrl: dataUrl } : prev
      );
      await updateUserProfilePhoto(user.uid, profile, dataUrl);
      void refreshProfile(true);
      Alert.alert('Photo Saved', 'Your profile photo is synced to your account.');
    } catch (error) {
      void refreshProfile(true);
      Alert.alert(
        'Photo Upload Failed',
        getFriendlyErrorMessage(error, 'Could not update profile photo.')
      );
    } finally {
      setUpdatingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user?.uid || updatingPhoto || !profile?.photoUrl) return;
    setUpdatingPhoto(true);
    try {
      patchProfileLocal((prev) => (prev ? { ...prev, photoUrl: '' } : prev));
      await updateUserProfilePhoto(user.uid, profile, '');
      void refreshProfile(true);
    } catch (error) {
      void refreshProfile(true);
      Alert.alert(
        'Error',
        getFriendlyErrorMessage(error, 'Could not remove profile photo.')
      );
    } finally {
      setUpdatingPhoto(false);
    }
  };

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Card style={styles.heroCard}>
        <Pressable
          onPress={() => void handleChangePhoto()}
          disabled={updatingPhoto}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          style={styles.avatarWrap}
        >
          <Avatar
            name={displayName}
            email={profile?.email || user?.email}
            photoUrl={profile?.photoUrl}
            size={68}
            variant="solid"
          />
          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={12} color={Colors.accentTextOn} />
          </View>
        </Pressable>
        <View style={styles.heroInfo}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{email}</Text>
          <View style={styles.badgeRow}>
            <Badge
              label={isAdmin ? 'Admin / Trainer' : 'Member'}
              tone={isAdmin ? 'accent' : 'neutral'}
            />
            {user?.uid ? (
              <Badge label={`UID ${user.uid.slice(0, 8)}`} tone="neutral" />
            ) : null}
          </View>
          <View style={styles.photoActionsRow}>
            <Pressable
              onPress={() => void handleChangePhoto()}
              disabled={updatingPhoto}
              style={styles.photoActionPill}
            >
              <Ionicons name="images-outline" size={13} color={Colors.accent} />
              <Text style={styles.photoActionText}>
                {updatingPhoto
                  ? 'Saving...'
                  : profile?.photoUrl
                  ? 'Change Photo'
                  : 'Add Photo'}
              </Text>
            </Pressable>
            {profile?.photoUrl ? (
              <Pressable
                onPress={() => void handleRemovePhoto()}
                disabled={updatingPhoto}
                style={styles.photoRemovePill}
              >
                <Text style={styles.photoRemoveText}>Remove</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Profile & Body Metrics</Text>

        <ProfileRow
          icon="call-outline"
          label="Phone Number"
          value={profile?.phoneNumber || 'Not set'}
          onEdit={() => setEditingField('phoneNumber')}
        />
        <ProfileRow
          icon="barbell-outline"
          label="Weight"
          value={weight ? `${weight} kg` : 'Not set'}
          onEdit={() => setEditingField('weight')}
        />
        <ProfileRow
          icon="resize-outline"
          label="Height"
          value={height ? `${height} cm` : 'Not set'}
          onEdit={() => setEditingField('height')}
        />
        <View style={styles.bmiRow}>
          <View style={styles.rowLeft}>
            <Ionicons name="pulse-outline" size={18} color={Colors.accent} />
            <View>
              <Text style={styles.rowLabel}>Computed BMI</Text>
              <Text style={styles.rowValue}>
                {bmiValue ? bmiValue.toFixed(2) : '—'}
              </Text>
            </View>
          </View>
          <Badge
            label={getBmiCategoryLabel(bmiCategory)}
            tone={
              bmiCategory === 'normal'
                ? 'success'
                : bmiCategory === 'underweight'
                ? 'info'
                : bmiCategory === 'overweight'
                ? 'warning'
                : 'neutral'
            }
          />
        </View>
      </Card>

      {isAdmin ? (
        <Card highlighted style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Trainer Admin Console</Text>
          <Text style={styles.sectionSubtitle}>
            Manage day-wise workouts, diet plans, tips, and member reminders.
          </Text>
          <AppButton
            title="Open Admin Panel"
            onPress={() => router.push('/admin')}
            leftIcon={
              <Ionicons
                name="shield-checkmark"
                size={18}
                color={Colors.accentTextOn}
              />
            }
          />
        </Card>
      ) : null}

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Account & Preferences</Text>
        <AppButton
          title="Progress Hub & Weekly Check-In"
          onPress={() => router.push('/progress')}
          variant="secondary"
        />
        <AppButton
          title="Push Notification & Reminder Settings"
          onPress={() => router.push('/settings')}
          variant="secondary"
        />
        <AppButton
          title="Change Password"
          onPress={() => setPasswordModalOpen(true)}
          variant="secondary"
        />
        <AppButton
          title="Send Password Reset Email"
          onPress={() => void handleSendResetEmail()}
          variant="secondary"
          loading={sendingReset}
        />
        <AppButton
          title="Log Out"
          onPress={handleLogout}
          variant="danger"
        />
      </Card>

      <EditMetricModal
        visible={Boolean(editingField)}
        field={editingField}
        initialValue={
          editingField === 'phoneNumber'
            ? profile?.phoneNumber || ''
            : editingField === 'weight'
            ? weight
              ? String(weight)
              : ''
            : height
            ? String(height)
            : ''
        }
        currentWeight={weight}
        currentHeight={height}
        saving={savingMetric}
        onClose={() => setEditingField(null)}
        onSave={handleSaveMetric}
      />

      <ChangePasswordModal
        visible={passwordModalOpen}
        saving={savingPassword}
        onClose={() => setPasswordModalOpen(false)}
        onSubmit={handleChangePassword}
      />
    </ScreenContainer>
  );
}

function ProfileRow({
  icon,
  label,
  value,
  onEdit,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onEdit: () => void;
}) {
  return (
    <View style={styles.profileRow}>
      <View style={styles.rowLeft}>
        <Ionicons name={icon} size={18} color={Colors.textSecondary} />
        <View>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowValue}>{value}</Text>
        </View>
      </View>
      <Pressable
        onPress={onEdit}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Edit ${label}`}
        style={styles.editBtn}
      >
        <Text style={styles.editText}>Edit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  avatarWrap: {
    position: 'relative',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    marginTop: 6,
  },
  photoActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accentMuted,
    borderWidth: 1,
    borderColor: Colors.accentBorder,
  },
  photoActionText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.accent,
    fontWeight: '700',
  },
  photoRemovePill: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceElevated,
  },
  photoRemoveText: {
    ...Typography.caption,
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  heroInfo: {
    flex: 1,
    gap: 4,
  },
  name: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  email: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: 4,
  },
  sectionCard: {
    gap: Spacing.md,
  },
  sectionTitle: {
    ...Typography.h2,
    color: Colors.textPrimary,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderSubtle,
  },
  bmiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Spacing.xs,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  rowLabel: {
    ...Typography.caption,
    color: Colors.textMuted,
    fontSize: 12,
  },
  rowValue: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
  },
  editBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  editText: {
    ...Typography.caption,
    color: Colors.accent,
    fontWeight: '700',
  },
});
