'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { DetectedPantryCandidate } from '@/app/api/pantry-scan/route';
import { useAppStore } from '@/components/AppStoreProvider';
import {
  CANONICAL_INGREDIENTS,
  getLocalizedIngredientName,
} from '@/lib/ingredients/dictionary';
import type { TranslationKey } from '@/lib/i18n/types';
import { PantryItem, Priority, Unit } from '@/lib/types';

interface PantryScannerModalProps {
  open: boolean;
  onClose: () => void;
  onConfirmItems: (items: PantryItem[]) => void;
}

interface EditableCandidate extends DetectedPantryCandidate {
  selected: boolean;
  priority: Priority;
  expiryDate: string;
  customId: string;
}

const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.8;
const MAX_SERVER_BYTES = 3_900_000;

function slugifyIngredient(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'custom_item';
}

function isHeicFile(file: File): boolean {
  const t = file.type.toLowerCase();
  if (t === 'image/heic' || t === 'image/heif') return true;
  const ext = file.name.toLowerCase().split('.').pop();
  return ext === 'heic' || ext === 'heif';
}

function isSupportedImageFile(file: File): boolean {
  if (isHeicFile(file)) return true;
  if (['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())) {
    return true;
  }
  const ext = file.name.toLowerCase().split('.').pop();
  return ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'].includes(ext ?? '');
}

async function compressImageToJpeg(file: File): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('DECODE_FAILED'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('DECODE_FAILED');
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
    );
    if (!blob) {
      throw new Error('ENCODE_FAILED');
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'pantry-photo';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function PantryScannerModal({
  open,
  onClose,
  onConfirmItems,
}: PantryScannerModalProps) {
  const { uiLanguage, t } = useAppStore();
  const [scanStage, setScanStage] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<EditableCandidate[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const scanning = scanStage !== 'idle';

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!open) return null;

  const setNewPreview = (file: File) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const runScan = async (file: File) => {
    if (!isSupportedImageFile(file)) {
      setError(t('scanner.unsupportedFile'));
      return;
    }

    setLastFile(file);
    setNewPreview(file);
    setError(null);
    setCandidates([]);
    setScanStage('preparing');

    try {
      let uploadFile: File = file;
      try {
        uploadFile = await compressImageToJpeg(file);
        setNewPreview(uploadFile);
      } catch {
        if (isHeicFile(file) && file.size <= MAX_SERVER_BYTES) {
          uploadFile = file;
        } else if (isHeicFile(file)) {
          setError(
            'This HEIC photo is too large for your browser to resize. Please choose a smaller photo or convert it to JPEG.'
          );
          return;
        } else if (file.size > MAX_SERVER_BYTES) {
          setError('Could not resize this image. Please try another JPEG, PNG, or WebP photo.');
          return;
        }
      }

      setScanStage('uploading');
      const formData = new FormData();
      formData.append('file', uploadFile);

      const res = await fetch('/api/pantry-scan', {
        method: 'POST',
        body: formData,
      });

      const rawText = await res.text();
      let data: {
        status?: string;
        error?: string;
        items?: DetectedPantryCandidate[];
      } = {};
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        setError(
          res.status === 413
            ? 'Photo was still too large for the server. Please try a closer or lower-resolution photo.'
            : 'Unexpected response from photo scanner. Please try again or add ingredients manually.'
        );
        return;
      }

      if (data.status === 'not_configured') {
        setError(
          data.error ??
            'Photo scanning requires a server-side Gemini API key. You can still add ingredients manually.'
        );
        return;
      }

      if (!res.ok || data.status !== 'ok') {
        setError(data.error ?? 'Could not scan this photo. Please try again or add manually.');
        return;
      }

      const list: EditableCandidate[] = (data.items ?? []).map((item) => ({
        ...item,
        selected: Boolean(item.ingredientId) && item.confidence === 'high',
        priority: 'Normal' as Priority,
        expiryDate: '',
        customId: slugifyIngredient(item.detectedName),
      }));

      if (list.length === 0) {
        setError('No recognizable grocery items were found in this photo.');
      }
      setCandidates(list);
    } catch {
      setError('Could not scan this photo. Check your connection and retry, or add manually.');
    } finally {
      setScanStage('idle');
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runScan(file);
  };

  const handleConfirm = () => {
    const confirmed: PantryItem[] = [];
    const invalidNames: string[] = [];
    for (const c of candidates) {
      if (!c.selected) continue;
      const targetId = c.ingredientId || c.customId;
      if (!targetId) continue;
      if (!Number.isFinite(c.suggestedQuantity) || c.suggestedQuantity <= 0) {
        // Never drop a row silently: an emptied quantity field used to make the
        // item disappear with no explanation.
        invalidNames.push(c.detectedName);
        continue;
      }
      confirmed.push({
        ingredientId: targetId,
        quantity: c.suggestedQuantity,
        unit: c.unit,
        priority: c.priority,
        ...(c.expiryDate ? { expiryDate: c.expiryDate } : {}),
      });
    }
    if (invalidNames.length > 0) {
      setError(
        `Please enter a quantity greater than 0 for: ${invalidNames.join(', ')}.`
      );
      return;
    }
    if (confirmed.length > 0) {
      onConfirmItems(confirmed);
    }
    setCandidates([]);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pantry-scanner-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-[var(--primary-forest)]" aria-hidden="true" />
            <div>
              <h2
                id="pantry-scanner-title"
                className="text-base font-semibold text-[var(--text-charcoal)]"
              >
                {t('scanner.title')}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {t('scanner.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-warm)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Take Photo & Choose from Gallery Buttons */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={scanning}
            onClick={() => cameraInputRef.current?.click()}
            className="uf-btn uf-btn-primary min-h-[44px] text-xs"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>{t('scanner.takePhoto')}</span>
          </button>
          <button
            type="button"
            disabled={scanning}
            onClick={() => galleryInputRef.current?.click()}
            className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
          >
            <ImageIcon className="h-4 w-4 text-[var(--link-forest)]" aria-hidden="true" />
            <span>{t('scanner.chooseGallery')}</span>
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
            capture="environment"
            disabled={scanning}
            onChange={handleInputChange}
            className="sr-only"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
            disabled={scanning}
            onChange={handleInputChange}
            className="sr-only"
          />
        </div>

        {/* Image Preview & Progress */}
        {(previewUrl || scanning) && (
          <div className="mt-4 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
            {previewUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={t('scanner.title')}
                className="max-h-48 w-full object-contain bg-black/5"
              />
            )}
            {scanning && (
              <div className="flex items-center justify-center gap-2 border-t border-[var(--border-subtle)] px-3 py-2.5 text-xs font-medium text-[var(--text-charcoal)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--primary-forest)]" />
                <span>
                  {scanStage === 'preparing'
                    ? t('scanner.resizing')
                    : t('scanner.detecting')}
                </span>
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--badge-warn-border)] bg-[var(--badge-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--badge-warn-text)]"
          >
            <span>{error}</span>
            <div className="flex items-center gap-2">
              {lastFile && !scanning && (
                <button
                  type="button"
                  onClick={() => void runScan(lastFile)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--badge-warn-border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-charcoal)] hover:bg-[var(--bg-warm)]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>{t('common.retry')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold underline"
              >
                {t('scanner.addManually')}
              </button>
            </div>
          </div>
        )}

        {candidates.length > 0 && (
          <div className="mt-4 space-y-2.5">
            <p className="text-xs font-semibold text-[var(--text-charcoal)]">
              {t('scanner.detectedItems', { count: candidates.length })}
            </p>
            <ul className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-ivory)]">
              {candidates.map((item, idx) => {
                const isMapped = Boolean(item.ingredientId);
                const displayName = item.ingredientId
                  ? getLocalizedIngredientName(item.ingredientId, uiLanguage)
                  : item.detectedName;
                return (
                  <li key={`${item.detectedName}-${idx}`} className="space-y-2 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 font-medium text-[var(--text-charcoal)]">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => {
                            const next = [...candidates];
                            next[idx] = { ...item, selected: e.target.checked };
                            setCandidates(next);
                          }}
                          className="h-4 w-4 rounded accent-[var(--primary-forest)]"
                        />
                        <span>{displayName}</span>
                      </label>
                      <span className="rounded-md bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">
                        {isMapped
                          ? item.confidence === 'high'
                            ? t('voice.confidenceHigh')
                            : t('voice.confidenceFuzzy')
                          : t('scanner.customUnmapped')}
                      </span>
                    </div>

                    {!isMapped && (
                      <div className="flex flex-wrap items-center gap-2 pl-6">
                        <label className="text-[11px] text-[var(--text-muted)]" htmlFor={`map-${idx}`}>
                          {t('scanner.mapTo')}
                        </label>
                        <select
                          id={`map-${idx}`}
                          value={item.ingredientId ?? '__custom__'}
                          onChange={(e) => {
                            const val = e.target.value;
                            const next = [...candidates];
                            if (val === '__custom__') {
                              next[idx] = {
                                ...item,
                                ingredientId: undefined,
                                canonicalName: undefined,
                              };
                            } else {
                              const found = CANONICAL_INGREDIENTS.find((ing) => ing.id === val);
                              next[idx] = {
                                ...item,
                                ingredientId: val,
                                canonicalName: found?.name ?? val,
                                unit: found?.defaultUnit ?? item.unit,
                                selected: true,
                              };
                            }
                            setCandidates(next);
                          }}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                        >
                          <option value="__custom__">
                            {t('scanner.addAsCustom', { name: item.detectedName })}
                          </option>
                          {item.suggestedMatches && item.suggestedMatches.length > 0 && (
                            <optgroup label="Suggested">
                              {item.suggestedMatches.map((m) => (
                                <option key={m.id} value={m.id}>
                                  {getLocalizedIngredientName(m.id, uiLanguage)} ({t(`unit.${m.defaultUnit}` as TranslationKey)})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          <optgroup label="All">
                            {CANONICAL_INGREDIENTS.map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {getLocalizedIngredientName(ing, uiLanguage)}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>
                    )}

                    {item.selected && (
                      <div className="flex flex-wrap items-center gap-2 pl-6">
                        <input
                          type="number"
                          min="0.1"
                          step="any"
                          value={item.suggestedQuantity}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const next = [...candidates];
                            next[idx] = {
                              ...item,
                              suggestedQuantity: Number.isFinite(val) ? val : 1,
                            };
                            setCandidates(next);
                          }}
                          aria-label={`${t('pantry.quantity')} ${displayName}`}
                          className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                        />
                        {isMapped ? (
                          <span className="text-[var(--text-muted)]">
                            {t(`unit.${item.unit}` as TranslationKey)}
                          </span>
                        ) : (
                          <select
                            value={item.unit}
                            onChange={(e) => {
                              const next = [...candidates];
                              next[idx] = { ...item, unit: e.target.value as Unit };
                              setCandidates(next);
                            }}
                            aria-label={`${t('unit.unit')} ${item.detectedName}`}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                          >
                            <option value="piece">{t('unit.piece')}</option>
                            <option value="g">{t('unit.g')}</option>
                            <option value="ml">{t('unit.ml')}</option>
                          </select>
                        )}
                        <select
                          value={item.priority}
                          onChange={(e) => {
                            const next = [...candidates];
                            next[idx] = {
                              ...item,
                              priority: e.target.value as Priority,
                            };
                            setCandidates(next);
                          }}
                          aria-label={`${t('pantry.priority')} ${displayName}`}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                        >
                          <option value="Normal">{t('common.normal')}</option>
                          <option value="Soon">{t('common.soon')}</option>
                          <option value="Today">{t('common.today')}</option>
                        </select>
                        <input
                          type="date"
                          value={item.expiryDate}
                          onChange={(e) => {
                            const next = [...candidates];
                            next[idx] = { ...item, expiryDate: e.target.value };
                            setCandidates(next);
                          }}
                          aria-label={`${t('pantry.expiryOptional')} ${displayName}`}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] px-2 py-1 text-xs"
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="uf-btn uf-btn-secondary min-h-[44px] text-xs"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={!candidates.some((c) => c.selected)}
            onClick={handleConfirm}
            className="uf-btn uf-btn-primary min-h-[44px] text-xs"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('scanner.addSelected')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
