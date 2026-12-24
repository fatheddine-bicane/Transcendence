'use client';

import { useCallback, useEffect, useState } from 'react';
import { uploadFileWithProgress } from '../lib/upload';

type UploadToUrlFn = (
    url: string,
    file: File,
    contentType: string,
    errorMessage?: string,
) => Promise<void>;

type RunUploadOptions<TKey> = {
    key?: TKey;
    previewFile?: File;
    task: (uploadToUrl: UploadToUrlFn) => Promise<void>;
};

/**
 * Manages file upload lifecycle state (active flag, optional key, 0-100 progress,
 * and automatic ObjectURL preview cleanup).
 */
function useFileUpload<TKey = string>() {
    const [isUploading, setIsUploading] = useState(false);
    const [uploadingKey, setUploadingKey] = useState<TKey | null>(null);
    const [progress, setProgress] = useState<number | null>(null);
    const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        return () => {
            if (localPreviewUrl) {
                URL.revokeObjectURL(localPreviewUrl);
            }
        };
    }, [localPreviewUrl]);

    const runUpload = useCallback(async ({ key, previewFile, task }: RunUploadOptions<TKey>) => {
        if (previewFile) {
            setLocalPreviewUrl(URL.createObjectURL(previewFile));
        }
        setUploadingKey(key ?? null);
        setIsUploading(true);
        setProgress(0);

        try {
            await task((url, file, contentType, errorMessage) =>
                uploadFileWithProgress(url, file, contentType, setProgress, errorMessage),
            );
        } finally {
            setIsUploading(false);
            setUploadingKey(null);
            setProgress(null);
            setLocalPreviewUrl(null);
        }
    }, []);

    return {
        isUploading,
        uploadingKey,
        progress,
        localPreviewUrl,
        runUpload,
    };
}

export { useFileUpload };
