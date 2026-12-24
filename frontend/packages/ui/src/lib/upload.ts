/**
 * Uploads a file to a presigned URL using XMLHttpRequest so upload progress
 * (0-100) can be reported to the caller.
 */
export function uploadFileWithProgress(
    url: string,
    file: File,
    contentType: string,
    onProgress?: (percent: number) => void,
    errorMessage = 'Failed to upload file.',
): Promise<void> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', url);
        xhr.setRequestHeader('Content-Type', contentType);

        xhr.upload.onprogress = (event) => {
            if (event.lengthComputable && event.total > 0) {
                const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
                onProgress?.(percent);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                onProgress?.(100);
                resolve();
            } else {
                reject(new Error(errorMessage));
            }
        };

        xhr.onerror = () => {
            reject(new Error(errorMessage));
        };

        xhr.onabort = () => {
            reject(new Error(errorMessage));
        };

        xhr.send(file);
    });
}
