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
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_MESSAGES } from '../common/constants/error-messages.js';
import {
    DEFAULT_DOWNLOAD_URL_EXPIRES_IN_SECONDS,
    DEFAULT_UPLOAD_URL_EXPIRES_IN_SECONDS,
} from './constants/s3.constants.js';

@Injectable()
export class S3Service {
    private readonly s3Client: S3Client;
    private readonly bucketName: string;

    constructor(private readonly config: ConfigService) {
        this.bucketName = this.config.getOrThrow('AWS_BUCKET_NAME');

        this.s3Client = new S3Client({
            region: this.config.getOrThrow('AWS_S3_REGION'),
            credentials: {
                accessKeyId: this.config.getOrThrow('AWS_ACCESS_KEY_ID'),
                secretAccessKey: this.config.getOrThrow(
                    'AWS_SECRET_ACCESS_KEY',
                ),
            },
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

        return await getSignedUrl(this.s3Client, command, { expiresIn });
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

        return await getSignedUrl(this.s3Client, command, { expiresIn });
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
