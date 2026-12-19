import { useMemo, useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, File as FileIcon, HardDrive, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/errors';
import { isSupabaseConfigured } from '@/lib/supabase';
import { formatBytes, formatDateTime } from '@/lib/utils';
import {
  deleteWorkspaceFile,
  getFileSignedUrl,
  listFiles,
  uploadWorkspaceFile,
} from '@/services/domainServices';
import { useAuthStore } from '@/stores/authStore';
import { useWorkspaceStore } from '@/stores/workspaceStore';
import type { FileRecord } from '@/types/database';

export function FilesPage() {
  const { can } = usePermissions();
  const user = useAuthStore((s) => s.user);
  const workspaceId = useWorkspaceStore((s) => s.activeWorkspaceId) ?? '';
  const queryClient = useQueryClient();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [uploadCategory, setUploadCategory] = useState('document');
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ record: FileRecord; url: string } | null>(null);
  const [deleting, setDeleting] = useState<FileRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const filesQ = useQuery({
    queryKey: ['files', workspaceId],
    queryFn: () => listFiles(workspaceId),
    enabled: Boolean(workspaceId && isSupabaseConfigured),
  });

  const filtered = useMemo(() => {
    const list = filesQ.data ?? [];
    return categoryFilter === 'all' ? list : list.filter((f) => f.category === categoryFilter);
  }, [filesQ.data, categoryFilter]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !workspaceId || !user) return;
    setUploading(true);
    try {
      await uploadWorkspaceFile({
        workspaceId,
        file,
        category: uploadCategory,
        uploadedBy: user.id,
      });
      await queryClient.invalidateQueries({ queryKey: ['files', workspaceId] });
      toast.success(`Uploaded ${file.name}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to upload file'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePreview = async (record: FileRecord) => {
    try {
      const url = await getFileSignedUrl(record.storage_path);
      setPreview({ record, url });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to generate preview URL'));
    }
  };

  const handleDownload = async (record: FileRecord) => {
    try {
      const url = await getFileSignedUrl(record.storage_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download file'));
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setRemoving(true);
    try {
      await deleteWorkspaceFile(deleting);
      await queryClient.invalidateQueries({ queryKey: ['files', workspaceId] });
      toast.success('File deleted');
      setDeleting(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete file'));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="File Manager"
        description="Upload, preview, download, and organize workspace assets backed by Supabase Storage."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Select
                aria-label="Upload category"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                options={[
                  { value: 'document', label: 'Document' },
                  { value: 'image', label: 'Image' },
                  { value: 'spreadsheet', label: 'Spreadsheet' },
                  { value: 'contract', label: 'Contract' },
                ]}
              />
            </div>
            {can('files.write') && (
              <label className="inline-flex">
                <input
                  type="file"
                  className="hidden"
                  disabled={!isSupabaseConfigured || !workspaceId || uploading}
                  onChange={handleUpload}
                />
                <span className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer">
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Uploading...' : 'Upload File'}
                </span>
              </label>
            )}
          </div>
        }
      />

      <div className="flex items-center justify-between gap-3">
        <div className="w-44">
          <Select
            aria-label="Filter files by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Categories' },
              { value: 'document', label: 'Document' },
              { value: 'image', label: 'Image' },
              { value: 'spreadsheet', label: 'Spreadsheet' },
              { value: 'contract', label: 'Contract' },
            ]}
          />
        </div>
        <span className="text-xs text-text-muted">{filtered.length} file(s)</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<HardDrive className="h-6 w-6" />}
          title="No files uploaded yet"
          description="Upload documents, images, or contracts to store them securely in Supabase Storage."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((file) => {
            const isImage = file.mime_type.startsWith('image/');
            return (
              <Card key={file.id} className="p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    {isImage ? <ImageIcon className="h-5 w-5" /> : <FileIcon className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">{file.name}</p>
                    <p className="text-xs text-text-muted">
                      {formatBytes(file.size_bytes)} • {formatDateTime(file.created_at)}
                    </p>
                    <Badge variant="default" className="mt-1.5">{file.category}</Badge>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1 border-t border-border-subtle pt-2.5">
                  <Button variant="ghost" size="sm" onClick={() => handlePreview(file)} leftIcon={<Eye className="h-3.5 w-3.5" />}>
                    Preview
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDownload(file)} leftIcon={<Download className="h-3.5 w-3.5" />}>
                    Download
                  </Button>
                  {can('files.delete') && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete file"
                      onClick={() => setDeleting(file)}
                      className="text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.record.name ?? 'File Preview'}
        size="xl"
      >
        {preview && (
          <div className="space-y-3">
            {preview.record.mime_type.startsWith('image/') ? (
              <img src={preview.url} alt={preview.record.name} className="max-h-[65vh] mx-auto rounded-lg" />
            ) : preview.record.mime_type === 'application/pdf' ? (
              <iframe title={preview.record.name} src={preview.url} className="h-[65vh] w-full rounded-lg border" />
            ) : (
              <div className="rounded-xl bg-bg-muted/50 p-6 text-center text-xs text-text-secondary">
                Inline preview is supported for images and PDFs. Click Download to open{' '}
                <strong>{preview.record.name}</strong>.
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete File"
        description={`Delete "${deleting?.name}" permanently from storage?`}
        confirmLabel="Delete File"
        loading={removing}
        onConfirm={handleDelete}
      />
    </div>
  );
}
