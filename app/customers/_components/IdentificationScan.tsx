"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, ImageUp, ScanLine, Trash2 } from "lucide-react";
import {
  AlertBanner,
  Button,
  SelectDropdown,
} from "@/app/components/ui";
import { focusRing, panel } from "@/app/components/ui/styles";
import type { IdType } from "@/app/lib/insurance-ops-types";
import {
  IDENTIFICATION_SCAN_ACCEPT,
  IDENTIFICATION_SCAN_MAX_MB,
  ID_TYPE_OPTIONS,
  buildIdentificationScanMeta,
  combineExtractedIdentification,
  identificationFieldLabel,
  type ExtractedIdentification,
  type FilledIdentificationField,
  type IdentificationScanMeta,
} from "@/app/lib/identification-scan";

interface IdentificationScanPanelProps {
  identificationType: IdType;
  onIdentificationTypeChange: (type: IdType) => void;
  scan: IdentificationScanMeta | null;
  filledFields: FilledIdentificationField[];
  onCaptured: (
    extracted: ExtractedIdentification,
    meta: IdentificationScanMeta
  ) => void;
  onClear: () => void;
}

async function readScanText(file: File): Promise<string> {
  const chunks: string[] = [];
  if (file.type.startsWith("text/") || /\.(txt|json)$/i.test(file.name)) {
    chunks.push(await file.text());
  }
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") {
    return chunks.join("\n");
  }

  try {
    const bitmap = await createImageBitmap(file);
    const runtime = window as Window & {
      BarcodeDetector?: new (options?: { formats?: string[] }) => {
        detect: (source: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
      };
      TextDetector?: new () => {
        detect: (source: ImageBitmap) => Promise<Array<{ rawValue?: string }>>;
      };
    };

    if (runtime.BarcodeDetector) {
      const detector = new runtime.BarcodeDetector({
        formats: ["qr_code", "pdf417", "aztec", "data_matrix"],
      });
      const codes = await detector.detect(bitmap);
      chunks.push(
        ...codes
          .map((code) => code.rawValue)
          .filter((value): value is string => Boolean(value))
      );
    }

    if (runtime.TextDetector) {
      const detector = new runtime.TextDetector();
      const texts = await detector.detect(bitmap);
      chunks.push(
        ...texts
          .map((entry) => entry.rawValue)
          .filter((value): value is string => Boolean(value))
      );
    }

    bitmap.close();
  } catch {
    // The image is still kept; staff can complete any unread fields.
  }

  return chunks.join("\n");
}

export function IdentificationScanPanel({
  identificationType,
  onIdentificationTypeChange,
  scan,
  filledFields,
  onCaptured,
  onClear,
}: IdentificationScanPanelProps) {
  const cameraInputId = useId();
  const uploadInputId = useId();
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleFile(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setError(null);

    if (file.size > IDENTIFICATION_SCAN_MAX_MB * 1024 * 1024) {
      setError(`The scan must be ${IDENTIFICATION_SCAN_MAX_MB} MB or smaller.`);
      return;
    }

    setReading(true);
    const extraText = await readScanText(file);
    const extracted = combineExtractedIdentification(
      file.name,
      identificationType,
      extraText
    );
    const meta = buildIdentificationScanMeta(file, extracted.identificationType);
    const nextPreview = file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : null;
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return nextPreview;
    });
    onCaptured(extracted, meta);
    setReading(false);
  }

  function clearScan() {
    setPreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    setError(null);
    onClear();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Identification
        </h2>
        <p className="text-sm text-slate-600">
          Scan the front of a National ID, passport, driver license, or other
          ID. The form fills from the scan — you do not need the back of the
          card.
        </p>
      </div>

      <div className={`space-y-4 p-4 ${panel}`}>
        <SelectDropdown
          label="Identification type"
          required
          value={identificationType}
          options={ID_TYPE_OPTIONS}
          onChange={(event) =>
            onIdentificationTypeChange(event.target.value as IdType)
          }
        />

        <input
          ref={cameraRef}
          id={cameraInputId}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(event) => {
            void handleFile(event.target.files);
            event.target.value = "";
          }}
        />
        <input
          ref={uploadRef}
          id={uploadInputId}
          type="file"
          accept={IDENTIFICATION_SCAN_ACCEPT}
          hidden
          onChange={(event) => {
            void handleFile(event.target.files);
            event.target.value = "";
          }}
        />

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="primary"
            size="md"
            loading={reading}
            leftIcon={<Camera className="h-4 w-4" />}
            onClick={() => cameraRef.current?.click()}
          >
            Scan ID
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={reading}
            leftIcon={<ImageUp className="h-4 w-4" />}
            onClick={() => uploadRef.current?.click()}
          >
            Upload photo
          </Button>
        </div>

        {error && (
          <AlertBanner
            type="error"
            title="Unable to read scan"
            message={error}
            onDismiss={() => setError(null)}
          />
        )}

        {scan && (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Front of ${scan.purpose}`}
                className="h-36 w-56 rounded-md border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-36 w-56 items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-500">
                <ScanLine className="h-8 w-8" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-semibold text-slate-900">{scan.fileName}</p>
              <p className="text-sm text-slate-600">{scan.purpose}</p>
              {filledFields.length > 0 ? (
                <p className="text-sm text-slate-700">
                  Filled from scan:{" "}
                  {filledFields.map(identificationFieldLabel).join(", ")}.
                </p>
              ) : (
                <p className="text-sm text-slate-600">
                  ID photo attached. Enter any fields the scan could not read.
                </p>
              )}
              <button
                type="button"
                onClick={clearScan}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 ${focusRing}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove scan
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
