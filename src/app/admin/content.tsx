import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Badge } from '@/components/common/Badge';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingOverlay } from '@/components/common/LoadingOverlay';
import { ScreenContainer } from '@/components/common/ScreenContainer';
import { Colors, Radius, Spacing, Typography } from '@/constants/theme';
import {
  createContentAdmin,
  deleteContentAdmin,
  fetchVisibleContent,
  seedDemoContentAdmin,
  updateContentAdmin,
} from '@/services/firestore';
import type { BmiCategory, ContentItem, ContentType } from '@/types/models';
import { getBmiCategoryLabel } from '@/utils/bmi';
import { getFriendlyErrorMessage } from '@/utils/errors';
import {
  BMI_CATEGORIES,
  CONTENT_TYPES,
  getContentTypeLabel,
  getPlanLevelLabel,
} from '@/utils/subscription';

type EditorForm = {
  id?: string;
  title: string;
  description: string;
  content: string;
  videoUrl: string;
  formCues: string;
  type: ContentType;
  planLevel: number;
  dayNumber: string;
  bmiCategory: BmiCategory;
};

const EMPTY_FORM: EditorForm = {
  title: '',
  description: '',
  content: '',
  videoUrl: '',
  formCues: '',
  type: 'workout',
  planLevel: 1,
  dayNumber: '1',
  bmiCategory: 'normal',
};

export default function AdminContentScreen() {
  const router = useRouter();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | ContentType>('all');
  const [errorText, setErrorText] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<EditorForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadContent = useCallback(async () => {
    setErrorText('');
    try {
      const next = await fetchVisibleContent();
      next.sort((a, b) => a.dayNumber - b.dayNumber || a.title.localeCompare(b.title));
      setItems(next);
    } catch (error) {
      setErrorText(getFriendlyErrorMessage(error, 'Failed to load content.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const next = await fetchVisibleContent();
        if (cancelled) return;
        next.sort((a, b) => a.dayNumber - b.dayNumber || a.title.localeCompare(b.title));
        setItems(next);
        setErrorText('');
      } catch (error) {
        if (cancelled) return;
        setErrorText(getFriendlyErrorMessage(error, 'Failed to load content.'));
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
  }, []);

  const filtered = useMemo(
    () =>
      items.filter((i) => (typeFilter === 'all' ? true : i.type === typeFilter)),
    [items, typeFilter]
  );

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (item: ContentItem) => {
    setForm({
      id: item.id,
      title: item.title,
      description: item.description,
      content: item.content || '',
      videoUrl: item.videoUrl || '',
      formCues: item.formCues || '',
      type: item.type,
      planLevel: item.planLevel,
      dayNumber: String(item.dayNumber),
      bmiCategory: item.bmiCategory,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    const dayNum = Number(form.dayNumber);
    if (!form.title.trim() || !form.description.trim()) {
      Alert.alert('Missing Fields', 'Title and description are required.');
      return;
    }
    if (!Number.isInteger(dayNum) || dayNum < 1 || dayNum > 30) {
      Alert.alert('Invalid Day', 'Day number must be between 1 and 30.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        content: form.content,
        videoUrl: form.videoUrl,
        formCues: form.formCues,
        type: form.type,
        planLevel: form.planLevel,
        dayNumber: dayNum,
        bmiCategory: form.bmiCategory,
      };
      if (form.id) {
        await updateContentAdmin(form.id, payload);
      } else {
        await createContentAdmin(payload);
      }
      setModalOpen(false);
      await loadContent();
    } catch (error) {
      Alert.alert(
        'Save Failed',
        getFriendlyErrorMessage(error, 'Could not save content.')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: ContentItem) => {
    Alert.alert('Delete Content?', `Remove "${item.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteContentAdmin(item.id);
            await loadContent();
          } catch (error) {
            Alert.alert(
              'Delete Failed',
              getFriendlyErrorMessage(error, 'Could not delete content.')
            );
          }
        },
      },
    ]);
  };

  const handleSeedDemoProgram = () => {
    Alert.alert(
      'Seed Full Demo Content?',
      'This publishes complete Workouts, Diet Plans, and Tips across Basic, Pro, and Premium plans and all 3 BMI categories (Days 1, 2, 3, and 7). Existing items are skipped safely.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Seed Now',
          onPress: async () => {
            setSeeding(true);
            try {
              const res = await seedDemoContentAdmin();
              await loadContent();
              Alert.alert(
                'Demo Content Ready',
                `Added ${res.created} new items (${res.skipped} already existed).`
              );
            } catch (error) {
              Alert.alert(
                'Seed Failed',
                getFriendlyErrorMessage(error, 'Could not seed demo content.')
              );
            } finally {
              setSeeding(false);
            }
          },
        },
      ]
    );
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadContent();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingOverlay label="Loading content library..." />;
  }

  return (
    <ScreenContainer refreshing={refreshing} onRefresh={handleRefresh}>
      <Pressable
        onPress={() => router.back()}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Back to admin overview"
        style={styles.backBtn}
      >
        <Ionicons name="arrow-back" size={20} color={Colors.textPrimary} />
        <Text style={styles.backText}>Admin Overview</Text>
      </Pressable>

      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.overline}>Content Manager</Text>
          <Text style={styles.title}>Workouts, Diets & Tips</Text>
        </View>
      </View>

      <AppButton title="Add Day Content" onPress={openCreateModal} />
      <AppButton
        title="Seed Full Demo Program (All Plans & BMI)"
        onPress={handleSeedDemoProgram}
        variant="secondary"
        loading={seeding}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChips}
      >
        {(['all', ...CONTENT_TYPES] as const).map((t) => {
          const active = typeFilter === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTypeFilter(t)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {t === 'all' ? 'All' : getContentTypeLabel(t)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {errorText ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Load Error"
          message={errorText}
          actionLabel="Retry"
          onAction={() => void loadContent()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title="No Matching Content"
          message="Tap Add Day Content to publish a workout, diet plan, or tip."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => (
            <Card key={item.id} style={styles.itemCard}>
              <View style={styles.itemTop}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Badge label={`Day ${item.dayNumber}`} tone="accent" />
              </View>
              <Text style={styles.itemDesc}>{item.description}</Text>
              <View style={styles.badgeRow}>
                <Badge label={getContentTypeLabel(item.type)} tone="info" />
                <Badge label={getPlanLevelLabel(item.planLevel)} tone="neutral" />
                <Badge label={getBmiCategoryLabel(item.bmiCategory)} tone="neutral" />
              </View>
              <View style={styles.itemActions}>
                <AppButton
                  title="Edit"
                  onPress={() => openEditModal(item)}
                  variant="secondary"
                  style={styles.actionBtn}
                />
                <AppButton
                  title="Delete"
                  onPress={() => handleDelete(item)}
                  variant="danger"
                  style={styles.actionBtn}
                />
              </View>
            </Card>
          ))}
        </View>
      )}

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!saving) setModalOpen(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {form.id ? 'Edit Content' : 'New Day Content'}
            </Text>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.modalForm}
            >
              <AppInput
                label="Title"
                value={form.title}
                onChangeText={(title) => setForm((p) => ({ ...p, title }))}
                placeholder="Chest Workout Day 1"
              />
              <AppInput
                label="Short Description"
                value={form.description}
                onChangeText={(description) => setForm((p) => ({ ...p, description }))}
                placeholder="Summary shown on member dashboard"
                multiline
              />
              <AppInput
                label="Detailed Content (Optional)"
                value={form.content}
                onChangeText={(content) => setForm((p) => ({ ...p, content }))}
                placeholder="Full routine, sets, reps, or recipe"
                multiline
              />
              <AppInput
                label="Demo Video URL (Optional)"
                value={form.videoUrl}
                onChangeText={(videoUrl) => setForm((p) => ({ ...p, videoUrl }))}
                placeholder="https://youtube.com/... or MP4 link"
                autoCapitalize="none"
              />
              <AppInput
                label="Form Cues (Optional)"
                value={form.formCues}
                onChangeText={(formCues) => setForm((p) => ({ ...p, formCues }))}
                placeholder="Keep spine neutral, 2s eccentric"
                multiline
              />
              <AppInput
                label="Day Number (1-30)"
                value={form.dayNumber}
                onChangeText={(dayNumber) =>
                  setForm((p) => ({ ...p, dayNumber: dayNumber.replace(/\D/g, '') }))
                }
                keyboardType="number-pad"
                maxLength={2}
              />

              <Text style={styles.pickerLabel}>Type</Text>
              <View style={styles.optionRow}>
                {CONTENT_TYPES.map((type) => (
                  <Pressable
                    key={type}
                    onPress={() => setForm((p) => ({ ...p, type }))}
                    style={[
                      styles.chip,
                      form.type === type && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.type === type && styles.chipTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.pickerLabel}>Plan Level</Text>
              <View style={styles.optionRow}>
                {[1, 2, 3].map((level) => (
                  <Pressable
                    key={level}
                    onPress={() => setForm((p) => ({ ...p, planLevel: level }))}
                    style={[
                      styles.chip,
                      form.planLevel === level && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.planLevel === level && styles.chipTextActive,
                      ]}
                    >
                      {getPlanLevelLabel(level)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.pickerLabel}>BMI Category</Text>
              <View style={styles.optionRow}>
                {BMI_CATEGORIES.map((bmiCategory) => (
                  <Pressable
                    key={bmiCategory}
                    onPress={() => setForm((p) => ({ ...p, bmiCategory }))}
                    style={[
                      styles.chip,
                      form.bmiCategory === bmiCategory && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.bmiCategory === bmiCategory && styles.chipTextActive,
                      ]}
                    >
                      {getBmiCategoryLabel(bmiCategory)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                onPress={() => setModalOpen(false)}
                variant="secondary"
                disabled={saving}
                style={styles.actionBtn}
              />
              <AppButton
                title={form.id ? 'Update' : 'Publish'}
                onPress={() => void handleSave()}
                loading={saving}
                style={styles.actionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    alignSelf: 'flex-start',
  },
  backText: {
    ...Typography.bodyMedium,
    color: Colors.textPrimary,
  },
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
  filterChips: {
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    ...Typography.caption,
    color: Colors.textPrimary,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  chipTextActive: {
    color: Colors.accentTextOn,
    fontWeight: '700',
  },
  list: {
    gap: Spacing.md,
  },
  itemCard: {
    gap: Spacing.sm,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  itemTitle: {
    ...Typography.h3,
    color: Colors.textPrimary,
    flex: 1,
  },
  itemDesc: {
    ...Typography.caption,
    color: Colors.textSecondary,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  itemActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderTopWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.xl,
    maxHeight: '88%',
    gap: Spacing.md,
  },
  modalTitle: {
    ...Typography.h1,
    color: Colors.textPrimary,
  },
  modalForm: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  pickerLabel: {
    ...Typography.caption,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
