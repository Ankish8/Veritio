/**
 * Export Utilities
 *
 * Shared utility functions for file downloads and filename generation
 */

/**
 * Download a Blob as a file
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Create a filename with sanitized study title and timestamp
 */
export function createExportFilename(
  studyTitle: string,
  exportType: string,
  format: 'csv' | 'pdf'
): string {
  const sanitized = studyTitle
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50)

  // YYYY-MM-DD, the day it is for whoever downloads it
  const timestamp = new Date().toLocaleDateString('en-CA')

  return `${sanitized}_${exportType}_${timestamp}.${format}`
}
