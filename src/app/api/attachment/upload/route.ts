import { NextRequest, NextResponse } from 'next/server';
import { validatePdfBuffer, savePdfAttachment } from '@/lib/pdf';

export const dynamic = 'force-dynamic';

// Base64 expands PDF size by ~33%; 3 MB stays safely under Vercel's 4.5 MB request body limit.
const SERVERLESS_MAX_PDF_BYTES = 3 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file was uploaded.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const maxSizeBytes = process.env.VERCEL ? SERVERLESS_MAX_PDF_BYTES : 25 * 1024 * 1024;

    // Validate PDF magic bytes and size
    const validation = validatePdfBuffer(buffer, file.type, maxSizeBytes);
    if (!validation.isValid) {
      const sizeMb = (buffer.length / (1024 * 1024)).toFixed(1);
      const errorMsg =
        process.env.VERCEL && buffer.length > SERVERLESS_MAX_PDF_BYTES
          ? `PDF size (${sizeMb} MB) exceeds the 3 MB serverless upload limit. Please compress your PDF and try again.`
          : validation.error;
      return NextResponse.json({ error: errorMsg }, { status: 400 });
    }

    const saved = await savePdfAttachment(buffer, file.name);

    return NextResponse.json({
      success: true,
      originalFilename: file.name,
      filename: saved.safeFilename,
      sizeBytes: saved.size,
      sizeFormatted: `${(saved.size / 1024).toFixed(1)} KB`,
      path: saved.storedPath,
      base64: saved.base64,
    });
  } catch (err: any) {
    console.error('PDF upload error:', err);
    return NextResponse.json({ error: err.message || 'Failed to process file upload' }, { status: 500 });
  }
}
