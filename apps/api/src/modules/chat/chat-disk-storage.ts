import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { createWriteStream } from 'node:fs';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { finalize } from 'rxjs';

const paths = new WeakMap<Request, Set<string>>();
const pending = new WeakMap<Request, Set<Promise<void>>>();

async function removeUpload(path: string) {
  await rm(path, { force: true });
  await rmdir(dirname(path)).catch(() => {});
}

export const chatDiskStorage = {
  _handleFile(
    request: Request,
    file: Express.Multer.File,
    callback: (
      error: Error | null,
      info?: Partial<Express.Multer.File>,
    ) => void,
  ) {
    const abort = new AbortController();
    const abortRequest = () => abort.abort();
    request.once('aborted', abortRequest);
    if (request.aborted) abortRequest();
    const work = (async () => {
      try {
        const directory = await mkdtemp(join(tmpdir(), 'worksphere-chat-'));
        const path = join(directory, 'attachment');
        paths.get(request)?.add(path);
        const target = createWriteStream(path, { mode: 0o600, flags: 'wx' });
        try {
          await pipeline(file.stream, target, { signal: abort.signal });
          callback(null, { path, size: target.bytesWritten });
        } catch (error) {
          await removeUpload(path).catch(() => {});
          paths.get(request)?.delete(path);
          callback(
            error instanceof Error
              ? error
              : new Error('Attachment buffering failed'),
          );
        }
      } catch (error) {
        callback(
          error instanceof Error
            ? error
            : new Error('Attachment buffering failed'),
        );
      } finally {
        request.removeListener('aborted', abortRequest);
      }
    })();
    pending.get(request)?.add(work);
  },
  _removeFile(
    request: Request,
    file: Express.Multer.File,
    callback: (error: Error | null) => void,
  ) {
    void removeUpload(file.path).then(
      () => {
        paths.get(request)?.delete(file.path);
        callback(null);
      },
      (error: Error) => callback(error),
    );
  },
};

@Injectable()
export class ChatUploadCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    const uploaded = new Set<string>();
    const work = new Set<Promise<void>>();
    paths.set(request, uploaded);
    pending.set(request, work);
    return next.handle().pipe(
      finalize(() => {
        void Promise.allSettled(work).then(() => {
          paths.delete(request);
          pending.delete(request);
          return Promise.allSettled([...uploaded].map(removeUpload));
        });
      }),
    );
  }
}
