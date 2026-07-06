import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { promises as fs } from 'fs';
import { join, dirname } from 'path';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';

export interface StorageProvider {
  put(objectKey: string, buffer: Buffer, contentType: string): Promise<void>;
  delete(objectKey: string): Promise<void>;
  getPublicUrl(objectKey: string): string;
}

class LocalStorageProvider implements StorageProvider {
  constructor(
    private readonly uploadDir: string,
    private readonly baseUrl: string,
  ) {}

  async put(objectKey: string, buffer: Buffer, _contentType: string): Promise<void> {
    const filePath = join(process.cwd(), this.uploadDir, objectKey);
    await fs.mkdir(dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, buffer);
  }

  async delete(objectKey: string): Promise<void> {
    const filePath = join(process.cwd(), this.uploadDir, objectKey);
    try {
      await fs.unlink(filePath);
    } catch {
      // ignore missing files
    }
  }

  getPublicUrl(objectKey: string): string {
    return `${this.baseUrl}/${this.uploadDir}/${objectKey}`;
  }
}

class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(
    private readonly logger: Logger,
    config: {
      endpoint: string;
      region: string;
      bucket: string;
      accessKeyId: string;
      secretAccessKey: string;
      publicBaseUrl: string;
    },
  ) {
    this.bucket = config.bucket;
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/$/, '');
    this.client = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: true,
    });
  }

  async put(objectKey: string, buffer: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: buffer,
        ContentType: contentType,
      }),
    );
  }

  async delete(objectKey: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: objectKey,
        }),
      );
    } catch (error) {
      this.logger.warn(`S3 delete failed for ${objectKey}`, error);
    }
  }

  getPublicUrl(objectKey: string): string {
    return `${this.publicBaseUrl}/${objectKey}`;
  }
}

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private provider!: StorageProvider;
  private readonly uploadDir: string;

  constructor(private readonly configService: ConfigService) {
    this.uploadDir = this.configService.get<string>('UPLOAD_DIR', 'uploads');
  }

  async onModuleInit(): Promise<void> {
    const providerName = this.configService.get<string>('STORAGE_PROVIDER', 'local');
    const baseDomain = this.configService.get<string>('BASE_DOMAIN');
    const baseUrl =
      this.configService.get<string>('STORAGE_PUBLIC_URL') ||
      this.configService.get<string>('BASE_URL') ||
      (baseDomain ? `https://${baseDomain}` : 'http://localhost:3000');

    if (providerName === 's3') {
      const endpoint = this.configService.get<string>('S3_ENDPOINT');
      const bucket = this.configService.get<string>('S3_BUCKET');
      const accessKeyId = this.configService.get<string>('S3_ACCESS_KEY_ID');
      const secretAccessKey = this.configService.get<string>('S3_SECRET_ACCESS_KEY');
      const region = this.configService.get<string>('S3_REGION', 'auto');
      const publicUrl = this.configService.get<string>('STORAGE_PUBLIC_URL');

      if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) {
        this.logger.warn('S3 storage misconfigured — falling back to local storage');
        this.provider = new LocalStorageProvider(this.uploadDir, baseUrl);
        await this.ensureLocalDir();
        return;
      }

      this.provider = new S3StorageProvider(this.logger, {
        endpoint,
        region,
        bucket,
        accessKeyId,
        secretAccessKey,
        publicBaseUrl: publicUrl,
      });
      this.logger.log('Using S3-compatible object storage');
      return;
    }

    this.provider = new LocalStorageProvider(this.uploadDir, baseUrl);
    await this.ensureLocalDir();
    this.logger.log('Using local filesystem storage');
  }

  async put(objectKey: string, buffer: Buffer, contentType: string): Promise<void> {
    await this.provider.put(objectKey, buffer, contentType);
  }

  async delete(objectKey: string): Promise<void> {
    await this.provider.delete(objectKey);
  }

  getPublicUrl(objectKey: string): string {
    return this.provider.getPublicUrl(objectKey);
  }

  private async ensureLocalDir(): Promise<void> {
    await fs.mkdir(join(process.cwd(), this.uploadDir, 'products'), { recursive: true });
  }
}