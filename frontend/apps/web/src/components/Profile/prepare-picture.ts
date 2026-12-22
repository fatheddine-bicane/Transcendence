import { MAX_DOCUMENT_SIZE_BYTES } from '@/validation/counselor-onboarding';

const MAX_EDGE = 512;

// Re-encode locally to keep photos small and drop embedded camera metadata.
export async function preparePicture(file: File) {
    const type = file.type;
    if (
        (type !== 'image/png' && type !== 'image/jpeg') ||
        !file.size ||
        file.size >= MAX_DOCUMENT_SIZE_BYTES
    ) {
        throw new Error('Invalid picture');
    }

    const image = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    try {
        const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas unavailable');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
    } finally {
        image.close();
    }
    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (value) => (value ? resolve(value) : reject(new Error('Encoding failed'))),
            type,
            0.9,
        );
    });
    return { blob, type, preview: URL.createObjectURL(blob) } as const;
}
