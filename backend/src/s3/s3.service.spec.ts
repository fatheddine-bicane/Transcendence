import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    NotFound,
    PutObjectCommand,
    S3Client,
    S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import { S3Service } from './s3.service.js';

vi.mock('@aws-sdk/s3-request-presigner', () => ({
    getSignedUrl: vi.fn(),
}));

describe('S3Service', () => {
    let service: S3Service;

    beforeEach(() => {
        vi.clearAllMocks();
        const env: Record<string, string> = {
            AWS_BUCKET_NAME: 'test-bucket',
            AWS_S3_REGION: 'eu-west-1',
            AWS_ACCESS_KEY_ID: 'test-access-key',
            AWS_SECRET_ACCESS_KEY: 'test-secret-key',
        };
        const config = {
            get: vi.fn((key: string) => env[key]),
            getOrThrow: vi.fn((key: string) => env[key]),
        } as unknown as ConfigService;

        service = new S3Service(config);
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('signs browser URLs for the public endpoint and checks objects at the Compose endpoint', async () => {
        const realPresigner = await vi.importActual<
            typeof import('@aws-sdk/s3-request-presigner')
        >('@aws-sdk/s3-request-presigner');
        vi.mocked(getSignedUrl)
            .mockImplementationOnce(realPresigner.getSignedUrl)
            .mockImplementationOnce(realPresigner.getSignedUrl);

        const sendSpy = vi
            .spyOn(S3Client.prototype, 'send')
            .mockResolvedValue({} as never);
        const config = new ConfigService({
            AWS_BUCKET_NAME: 'test-bucket',
            AWS_S3_REGION: 'us-east-1',
            AWS_ACCESS_KEY_ID: 'test-access-key',
            AWS_SECRET_ACCESS_KEY: 'test-secret-key',
            AWS_S3_ENDPOINT: 'http://s3:8333',
            AWS_S3_PUBLIC_ENDPOINT: 'http://localhost:8333',
        });
        const localService = new S3Service(config);
        const uploadUrl = await localService.getUploadUrl(
            'application/pdf',
            'docs/test.pdf',
            1024,
        );
        const downloadUrl = await localService.getDownloadUrl('docs/test.pdf');
        expect(
            new URL(uploadUrl).searchParams.has('x-amz-checksum-crc32'),
        ).toBe(false);
        for (const url of [uploadUrl, downloadUrl]) {
            expect(url).toMatch(
                /^http:\/\/localhost:8333\/test-bucket\/docs\/test\.pdf\?/,
            );
        }

        await expect(
            localService.checkObjectExists('docs/test.pdf'),
        ).resolves.toBe(true);
        const client = sendSpy.mock.contexts[0] as S3Client;
        await expect(client.config.endpoint?.()).resolves.toMatchObject({
            hostname: 's3',
            port: 8333,
        });
    });

    describe('getUploadUrl', () => {
        it('generates a presigned PUT upload URL bound to contentType, objectKey, and ContentLength', async () => {
            const expectedUrl =
                'https://test-bucket.s3.eu-west-1.amazonaws.com/counselors/documents/ID_CARD/uuid.pdf?X-Amz-Signature=abc';
            vi.mocked(getSignedUrl).mockResolvedValue(expectedUrl);

            const url = await service.getUploadUrl(
                'application/pdf',
                'counselors/documents/ID_CARD/uuid.pdf',
                2048,
            );

            expect(url).toBe(expectedUrl);
            expect(getSignedUrl).toHaveBeenCalledTimes(1);

            const [client, command, options] = vi.mocked(getSignedUrl).mock
                .calls[0] as [
                S3Client,
                PutObjectCommand,
                { expiresIn: number },
            ];

            expect(client).toBeInstanceOf(S3Client);
            expect(command).toBeInstanceOf(PutObjectCommand);
            expect(command.input).toEqual({
                Bucket: 'test-bucket',
                Key: 'counselors/documents/ID_CARD/uuid.pdf',
                ContentType: 'application/pdf',
                ContentLength: 2048,
            });
            expect(options).toEqual({ expiresIn: 300 });
        });

        it('forwards custom expiresIn duration to getSignedUrl', async () => {
            vi.mocked(getSignedUrl).mockResolvedValue('https://signed-url');

            await service.getUploadUrl(
                'image/png',
                'counselors/documents/THERAPY_WORKSPACE/uuid.png',
                4096,
                60,
            );

            expect(getSignedUrl).toHaveBeenCalledWith(
                expect.any(S3Client),
                expect.any(PutObjectCommand),
                { expiresIn: 60 },
            );
        });
    });

    describe('checkProfilePicture', () => {
        it.each([
            ['png', 'image/png', '89504e470d0a1a0a'],
            ['jpeg', 'image/jpeg', 'ffd8ffe000104a46'],
        ])(
            'reads a small header for a %s picture',
            async (extension, type, hex) => {
                const spy = vi
                    .spyOn(S3Client.prototype, 'send')
                    .mockResolvedValue({
                        ContentType: type,
                        Body: {
                            transformToByteArray: async () =>
                                Buffer.from(hex, 'hex'),
                        },
                    } as never);
                expect(
                    await service.checkProfilePicture(`photo.${extension}`),
                ).toBe(true);
                expect(spy.mock.calls[0][0].input).toMatchObject({
                    Range: 'bytes=0-7',
                });
            },
        );

        it('rejects a renamed PDF even if its declared type is PNG', async () => {
            vi.spyOn(S3Client.prototype, 'send').mockResolvedValue({
                ContentType: 'image/png',
                Body: {
                    transformToByteArray: async () => Buffer.from('%PDF-1.7'),
                },
            } as never);
            await expect(
                service.checkProfilePicture('photo.png'),
            ).rejects.toThrow(ERROR_MESSAGES.DOCUMENT.INVALID_PICTURE);
        });
    });

    describe('checkObjectExists', () => {
        it('returns true when HeadObjectCommand succeeds', async () => {
            const sendSpy = vi
                .spyOn(S3Client.prototype, 'send')
                .mockResolvedValue({} as never);

            const exists = await service.checkObjectExists(
                'counselors/documents/ID_CARD/uuid.pdf',
            );

            expect(exists).toBe(true);
            const [command] = sendSpy.mock.calls[0];
            expect(command).toBeInstanceOf(HeadObjectCommand);
            expect(command.input).toEqual({
                Bucket: 'test-bucket',
                Key: 'counselors/documents/ID_CARD/uuid.pdf',
            });
        });

        it('returns false when S3 throws NotFound', async () => {
            vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(
                new NotFound({
                    message: 'NotFound',
                    $metadata: { httpStatusCode: 404 },
                }),
            );

            const exists = await service.checkObjectExists(
                'counselors/documents/ID_CARD/missing.pdf',
            );

            expect(exists).toBe(false);
        });

        it('returns false when S3 throws S3ServiceException with status 404', async () => {
            vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(
                new S3ServiceException({
                    name: 'NotFound',
                    $fault: 'client',
                    $metadata: { httpStatusCode: 404 },
                }),
            );

            const exists = await service.checkObjectExists(
                'counselors/documents/ID_CARD/missing.pdf',
            );

            expect(exists).toBe(false);
        });

        it('throws InternalServerErrorException on unexpected S3 errors', async () => {
            vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(
                new Error('AccessDenied'),
            );

            await expect(
                service.checkObjectExists(
                    'counselors/documents/ID_CARD/error.pdf',
                ),
            ).rejects.toThrow(
                new InternalServerErrorException(ERROR_MESSAGES.S3.UNEXPECTED),
            );
        });
    });

    describe('getDownloadUrl', () => {
        it('generates a presigned GET URL bound to Bucket and objectKey', async () => {
            const expectedUrl =
                'https://test-bucket.s3.eu-west-1.amazonaws.com/counselors/documents/ID_CARD/uuid.pdf?X-Amz-Signature=get123';
            vi.mocked(getSignedUrl).mockResolvedValue(expectedUrl);

            const url = await service.getDownloadUrl(
                'counselors/documents/ID_CARD/uuid.pdf',
            );

            expect(url).toBe(expectedUrl);
            const [client, command, options] = vi.mocked(getSignedUrl).mock
                .calls[0] as [
                S3Client,
                GetObjectCommand,
                { expiresIn: number },
            ];

            expect(client).toBeInstanceOf(S3Client);
            expect(command).toBeInstanceOf(GetObjectCommand);
            expect(command.input).toEqual({
                Bucket: 'test-bucket',
                Key: 'counselors/documents/ID_CARD/uuid.pdf',
            });
            expect(options).toEqual({ expiresIn: 300 });
        });

        it('forwards custom expiresIn duration to getSignedUrl', async () => {
            vi.mocked(getSignedUrl).mockResolvedValue('https://signed-get-url');

            await service.getDownloadUrl(
                'counselors/documents/ID_CARD/uuid.pdf',
                120,
            );

            expect(getSignedUrl).toHaveBeenCalledWith(
                expect.any(S3Client),
                expect.any(GetObjectCommand),
                { expiresIn: 120 },
            );
        });
    });

    describe('getDownloadUrl', () => {
        it('generates a presigned GET URL bound to Bucket and objectKey', async () => {
            const expectedUrl =
                'https://test-bucket.s3.eu-west-1.amazonaws.com/counselors/documents/ID_CARD/uuid.pdf?X-Amz-Signature=get123';
            vi.mocked(getSignedUrl).mockResolvedValue(expectedUrl);

            const url = await service.getDownloadUrl(
                'counselors/documents/ID_CARD/uuid.pdf',
            );

            expect(url).toBe(expectedUrl);
            const [client, command, options] = vi.mocked(getSignedUrl).mock
                .calls[0] as [
                S3Client,
                GetObjectCommand,
                { expiresIn: number },
            ];

            expect(client).toBeInstanceOf(S3Client);
            expect(command).toBeInstanceOf(GetObjectCommand);
            expect(command.input).toEqual({
                Bucket: 'test-bucket',
                Key: 'counselors/documents/ID_CARD/uuid.pdf',
            });
            expect(options).toEqual({ expiresIn: 300 });
        });

        it('forwards custom expiresIn duration to getSignedUrl', async () => {
            vi.mocked(getSignedUrl).mockResolvedValue('https://signed-get-url');

            await service.getDownloadUrl(
                'counselors/documents/ID_CARD/uuid.pdf',
                120,
            );

            expect(getSignedUrl).toHaveBeenCalledWith(
                expect.any(S3Client),
                expect.any(GetObjectCommand),
                { expiresIn: 120 },
            );
        });
    });

    describe('deleteObject', () => {
        it('sends DeleteObjectCommand with configured Bucket and objectKey', async () => {
            const sendSpy = vi
                .spyOn(S3Client.prototype, 'send')
                .mockResolvedValue({} as never);

            await service.deleteObject(
                'counselors/documents/THERAPY_WORKSPACE/uuid.pdf',
            );

            const [command] = sendSpy.mock.calls[0];
            expect(command).toBeInstanceOf(DeleteObjectCommand);
            expect(command.input).toEqual({
                Bucket: 'test-bucket',
                Key: 'counselors/documents/THERAPY_WORKSPACE/uuid.pdf',
            });
        });

        it('throws InternalServerErrorException when S3 deletion fails', async () => {
            vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(
                new Error('S3 unavailable'),
            );

            await expect(
                service.deleteObject(
                    'counselors/documents/THERAPY_WORKSPACE/uuid.pdf',
                ),
            ).rejects.toThrow(
                new InternalServerErrorException(ERROR_MESSAGES.S3.UNEXPECTED),
            );
        });
    });
});
