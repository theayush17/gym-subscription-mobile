import React, { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import { calculateBmi, getBmiCategory, getBmiCategoryLabel } from '@/utils/bmi';
import { isValidPhone, parsePositiveMetric } from '@/utils/validation';

export type EditableProfileField = 'phoneNumber' | 'weight' | 'height';

type EditMetricModalProps = {
  visible: boolean;
  field: EditableProfileField | null;
  initialValue: string;
  currentWeight: number;
  currentHeight: number;
  saving: boolean;
  onClose: () => void;
  onSave: (field: EditableProfileField, parsedValue: string | number) => Promise<void>;
};

const FIELD_META: Record<
  EditableProfileField,
  { title: string; label: string; placeholder: string; keyboard: 'phone-pad' | 'decimal-pad' }
> = {
  phoneNumber: {
    title: 'Update Phone Number',
    label: 'Phone Number',
    placeholder: '+91 9876543210',
    keyboard: 'phone-pad',
  },
  weight: {
    title: 'Update Weight (kg)',
    label: 'Weight (kg)',
    placeholder: 'e.g. 72.5',
    keyboard: 'decimal-pad',
  },
  height: {
    title: 'Update Height (cm)',
    label: 'Height (cm)',
    placeholder: 'e.g. 175',
    keyboard: 'decimal-pad',
  },
};

export function EditMetricModal(props: EditMetricModalProps) {
  if (!props.visible || !props.field) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={props.onClose}>
      <EditMetricModalBody
        key={`${props.field}-${props.initialValue}`}
        field={props.field}
        initialValue={props.initialValue}
        currentWeight={props.currentWeight}
        currentHeight={props.currentHeight}
        saving={props.saving}
        onClose={props.onClose}
        onSave={props.onSave}
      />
    </Modal>
  );
}

function EditMetricModalBody({
  field,
  initialValue,
  currentWeight,
  currentHeight,
  saving,
  onClose,
  onSave,
}: Omit<EditMetricModalProps, 'visible' | 'field'> & { field: EditableProfileField }) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');

  const meta = FIELD_META[field];

  const previewWeight =
    field === 'weight' ? parsePositiveMetric(value, 20, 400) ?? 0 : currentWeight;
  const previewHeight =
    field === 'height' ? parsePositiveMetric(value, 50, 280) ?? 0 : currentHeight;
  const previewBmi =
    field === 'weight' || field === 'height'
      ? calculateBmi(previewWeight, previewHeight)
      : 0;

  const handleSave = () => {
    if (field === 'phoneNumber') {
      if (!isValidPhone(value)) {
        setError('Enter a valid phone number (10-15 digits).');
        return;
      }
      void onSave(field, value.trim());
      return;
    }

    const min = field === 'weight' ? 20 : 50;
    const max = field === 'weight' ? 400 : 280;
    const parsed = parsePositiveMetric(value, min, max);
    if (parsed === null) {
      setError(`Enter a valid ${field} between ${min} and ${max}.`);
      return;
    }
    void onSave(field, parsed);
  };

  return (
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <Text style={styles.title}>{meta.title}</Text>

        <AppInput
          label={meta.label}
          value={value}
          onChangeText={(text) => {
            setValue(text);
            setError('');
          }}
          placeholder={meta.placeholder}
          keyboardType={meta.keyboard}
          error={error}
        />

        {previewBmi > 0 ? (
          <View style={styles.bmiPreview}>
            <Text style={styles.bmiText}>
              Updated BMI: <Text style={styles.bmiBold}>{previewBmi}</Text> (
              {getBmiCategoryLabel(getBmiCategory(previewBmi))})
            </Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          <AppButton
            title="Cancel"
            onPress={onClose}
            variant="secondary"
            disabled={saving}
            style={styles.halfBtn}
          />
          <AppButton
            title="Save"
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
  bmiPreview: {
    backgroundColor: Colors.accentMuted,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
  },
  bmiText: {
    ...Typography.caption,
    color: Colors.textPrimary,
  },
  bmiBold: {
    fontWeight: '700',
    color: Colors.accent,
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
