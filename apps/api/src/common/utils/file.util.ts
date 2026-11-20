export function formatFileSize(bytes: number): string {
  if (bytes < 0) {
    throw new Error('File size cannot be negative.');
  }

  if (bytes === 0) {
    return '0 Bytes';
  }

  const units = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));

  const size = bytes / Math.pow(1024, index);

  return `${Number(size.toFixed(2))} ${units[index]}`;
}
