import { useState, type ChangeEvent } from 'react';
import type { z } from 'zod';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { parseCsvText, validateCsvRows, type CsvImportResult } from '@/lib/csv';

interface CsvImportModalProps<T> {
  open: boolean;
  onClose: () => void;
  title: string;
  expectedHeaders: string[];
  schema: z.ZodType<T>;
  onImport: (rows: T[]) => Promise<void>;
}

export function CsvImportModal<T>({
  open,
  onClose,
  title,
  expectedHeaders,
  schema,
  onImport,
}: CsvImportModalProps<T>) {
  const [result, setResult] = useState<CsvImportResult<T> | null>(null);
  const [filename, setFilename] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    const text = await file.text();
    const rawRows = parseCsvText(text);
    const validated = validateCsvRows(rawRows, schema);
    setResult(validated);
  };

  const handleConfirm = async () => {
    if (!result || result.validRows.length === 0) return;
    setSubmitting(true);
    try {
      await onImport(result.validRows);
      setResult(null);
      setFilename('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={`Expected CSV headers: ${expectedHeaders.join(', ')}`}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            loading={submitting}
            disabled={!result || result.validRows.length === 0}
            onClick={handleConfirm}
          >
            Import {result ? result.validRows.length : 0} Valid Row(s)
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-bg-muted/30 p-6 text-center cursor-pointer hover:border-indigo-500/60 transition-colors">
          <Upload className="mb-2 h-7 w-7 text-indigo-500" />
          <span className="text-sm font-medium text-text-primary">
            {filename ? filename : 'Select a CSV file to validate and import'}
          </span>
          <span className="mt-1 text-xs text-text-muted">UTF-8 .csv up to 5MB</span>
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFile} />
        </label>

        {result && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-3 text-xs">
              <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 px-3 py-2 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  <strong>{result.validRows.length}</strong> valid row(s) ready
                </span>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4" />
                <span>
                  <strong>{result.errors.length}</strong> invalid row(s)
                </span>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Row Validation Errors
                </p>
                {result.errors.map((err) => (
                  <p key={`${err.rowNumber}-${err.message}`} className="text-text-secondary">
                    Row {err.rowNumber}: {err.message}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
