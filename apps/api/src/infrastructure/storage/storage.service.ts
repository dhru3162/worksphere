import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetBucketAclCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;
  private readonly endpoint: string;

  constructor(private readonly configService: ConfigService) {
    this.endpoint = this.configService.getOrThrow<string>('B2_ENDPOINT');
    const region = this.configService.getOrThrow<string>('B2_REGION');

    this.bucketName = this.configService.getOrThrow<string>('B2_BUCKET_NAME');

    this.s3Client = new S3Client({
      endpoint: this.endpoint,
      region,
      forcePathStyle: true,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: this.configService.getOrThrow<string>('B2_KEY_ID'),
        secretAccessKey:
          this.configService.getOrThrow<string>('B2_APPLICATION_KEY'),
      },
    });
  }

  getBucketName(): string {
    return this.bucketName;
  }

  async isPrivateBucket(bucket: string): Promise<boolean> {
    const { Owner, Grants } = await this.s3Client.send(
      new GetBucketAclCommand({ Bucket: bucket }),
    );
    return (
      !!Owner?.ID &&
      !!Grants?.length &&
      Grants.every(
        (grant) =>
          grant.Grantee?.Type === 'CanonicalUser' &&
          grant.Grantee.ID === Owner.ID,
      )
    );
  }

  getPermanentUrl(key: string): string {
    const cleanEndpoint = this.endpoint.replace(/\/$/, '');
    return `${cleanEndpoint}/${this.bucketName}/${key}`;
  }

  async uploadFile(
    key: string,
    file: Buffer,
    contentType: string,
    bucket = this.bucketName,
  ): Promise<string> {
    return this.uploadStream(key, file, file.length, contentType, bucket);
  }

  async uploadStream(
    key: string,
    file: Buffer | Readable,
    size: number,
    contentType: string,
    bucket = this.bucketName,
  ): Promise<string> {
    try {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: file,
          ContentType: contentType,
          ContentLength: size,
        }),
      );

      return key;
    } catch (error) {
      this.logger.error(
        `Failed to upload file: ${key}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'File upload failed. Please try again.',
      );
    }
  }

  async deleteFile(key: string, bucket = this.bucketName): Promise<void> {
    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to delete file: ${key}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'File deletion failed. Please try again.',
      );
    }
  }

  async getSignedFileUrl(key: string, expiresIn = 900): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      return await getSignedUrl(this.s3Client, command, {
        expiresIn,
      });
    } catch (error) {
      this.logger.error(
        `Failed to generate signed URL for: ${key}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException(
        'Unable to generate file access URL.',
      );
    }
  }

  async getFile(
    key: string,
    bucket = this.bucketName,
    range?: string,
  ): Promise<{
    body: Readable;
    contentType: string;
    contentLength?: number;
    contentRange?: string;
  }> {
    try {
      const response = await this.s3Client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          Range: range,
        }),
      );

      if (!response.Body) {
        throw new NotFoundException('Image not found.');
      }

      if (!(response.Body instanceof Readable)) {
        throw new InternalServerErrorException(
          'Unable to read the stored image.',
        );
      }

      return {
        body: response.Body,
        contentType: response.ContentType ?? 'application/octet-stream',
        contentLength: response.ContentLength,
        contentRange: response.ContentRange,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        (typeof error === 'object' &&
          error !== null &&
          '$metadata' in error &&
          typeof error.$metadata === 'object' &&
          error.$metadata !== null &&
          'httpStatusCode' in error.$metadata &&
          error.$metadata.httpStatusCode === 404)
      ) {
        throw new NotFoundException('Image not found.');
      }

      this.logger.error(
        `Failed to retrieve file: ${key}`,
        error instanceof Error ? error.stack : undefined,
      );

      throw new InternalServerErrorException('Unable to retrieve the image.');
    }
  }
}
