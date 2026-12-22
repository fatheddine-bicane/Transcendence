import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    NotFound,
    PutObjectCommand,
    S3Client,
    type S3ClientConfig,
    S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
    BadRequestException,
    Injectable,
    InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import {
    DEFAULT_DOWNLOAD_URL_EXPIRES_IN_SECONDS,
    DEFAULT_UPLOAD_URL_EXPIRES_IN_SECONDS,
} from './constants/s3.constants.js';

@Injectable()
export class S3Service {
    private readonly s3Client: S3Client;
    private readonly presignClient: S3Client;
    private readonly bucketName: string;

    constructor(config: ConfigService) {
        this.bucketName = config.getOrThrow('AWS_BUCKET_NAME');

        const endpoint = config.get<string>('AWS_S3_ENDPOINT') || undefined;
        const publicEndpoint =
            config.get<string>('AWS_S3_PUBLIC_ENDPOINT') || endpoint;
        const clientConfig: S3ClientConfig = {
            region: config.getOrThrow<string>('AWS_S3_REGION'),
            credentials: {
                accessKeyId: config.getOrThrow<string>('AWS_ACCESS_KEY_ID'),
                secretAccessKey: config.getOrThrow<string>(
                    'AWS_SECRET_ACCESS_KEY',
                ),
            },
            // The uploader supplies the body after the URL is signed.
            requestChecksumCalculation: 'WHEN_REQUIRED',
        };

        this.s3Client = new S3Client({
            ...clientConfig,
            endpoint,
            forcePathStyle: Boolean(endpoint),
        });
        this.presignClient =
            publicEndpoint === endpoint
                ? this.s3Client
                : new S3Client({
                      ...clientConfig,
                      endpoint: publicEndpoint,
                      forcePathStyle: true,
                  });
    }

    /**
     * Generates a short-lived presigned S3 PUT URL bound to the given
     * contentType, objectKey, and exact ContentLength (fileSize).
     */
    async getUploadUrl(
        contentType: string,
        objectKey: string,
        fileSize: number,
        expiresIn = DEFAULT_UPLOAD_URL_EXPIRES_IN_SECONDS,
    ): Promise<string> {
        const command = new PutObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
            ContentType: contentType,
            ContentLength: fileSize,
        });

        return await getSignedUrl(this.presignClient, command, { expiresIn });
    }

    /**
     * Generates a short-lived presigned S3 GET URL for downloading the given objectKey.
     */
    async getDownloadUrl(
        objectKey: string,
        expiresIn = DEFAULT_DOWNLOAD_URL_EXPIRES_IN_SECONDS,
    ): Promise<string> {
        const command = new GetObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
        });

        return await getSignedUrl(this.presignClient, command, { expiresIn });
    }

    async checkProfilePicture(objectKey: string): Promise<boolean> {
        // A signed PUT and a client-supplied MIME type alone do not verify the file.
        const png = objectKey.endsWith('.png');
        const signature = png
            ? Buffer.from('89504e470d0a1a0a', 'hex')
            : Buffer.from('ffd8ff', 'hex');
        try {
            const { Body, ContentType } = await this.s3Client.send(
                new GetObjectCommand({
                    Bucket: this.bucketName,
                    Key: objectKey,
                    Range: 'bytes=0-7',
                }),
            );
            const header = await Body?.transformToByteArray();
            if (
                !header ||
                ContentType !== (png ? 'image/png' : 'image/jpeg') ||
                !signature.equals(header.subarray(0, signature.length))
            ) {
                throw new BadRequestException(
                    ERROR_MESSAGES.DOCUMENT.INVALID_PICTURE,
                );
            }
            return true;
        } catch (error) {
            if (error instanceof BadRequestException) throw error;
            if (
                error instanceof S3ServiceException &&
                error.$metadata.httpStatusCode === 404
            ) {
                return false;
            }
            throw new InternalServerErrorException(
                ERROR_MESSAGES.S3.UNEXPECTED,
            );
        }
    }

    /**
     * Verifies via HeadObjectCommand whether the object exists in S3.
     * Returns false when S3 responds with 404 / NotFound, and throws on unexpected errors.
     */
    async checkObjectExists(objectKey: string): Promise<boolean> {
        const command = new HeadObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
        });

        try {
            await this.s3Client.send(command);
            return true;
        } catch (error) {
            if (
                error instanceof NotFound ||
                (error instanceof S3ServiceException &&
                    error.$metadata.httpStatusCode === 404)
            ) {
                return false;
            }

            console.error('[S3Service -> checkObjectExists]: ', error);
            throw new InternalServerErrorException(
                ERROR_MESSAGES.S3.UNEXPECTED,
            );
        }
    }

    /**
     * Deletes an object from the configured S3 bucket.
     * S3 DeleteObject is idempotent when the key does not exist.
     */
    async deleteObject(objectKey: string): Promise<void> {
        const command = new DeleteObjectCommand({
            Bucket: this.bucketName,
            Key: objectKey,
        });

        try {
            await this.s3Client.send(command);
        } catch (error) {
            console.error('[S3Service -> deleteObject]: ', error);
            throw new InternalServerErrorException(
                ERROR_MESSAGES.S3.UNEXPECTED,
            );
        }
    }
}
