import {
    PutObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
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
}
