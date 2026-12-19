import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const campaignId = request.nextUrl.searchParams.get('campaignId');
    const filePath = request.nextUrl.searchParams.get('path');

    if (campaignId) {
      const campaign = await db.campaign.findUnique({
        where: { id: campaignId },
        select: {
          attachmentFilename: true,
          attachmentBase64: true,
          attachmentPath: true,
        },
      });

      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }

      const filename = (campaign.attachmentFilename || 'resume.pdf').replace(/"/g, '');
      if (campaign.attachmentBase64) {
        const buffer = Buffer.from(campaign.attachmentBase64, 'base64');
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${filename}"`,
            'Cache-Control': 'private, max-age=3600',
          },
        });
      }

      if (campaign.attachmentPath) {
        const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads/resumes');
        const resolvedPath = path.resolve(campaign.attachmentPath);
        if (!resolvedPath.startsWith(uploadDir)) {
          return NextResponse.json(
            { error: 'Access denied: Path is outside upload directory' },
            { status: 403 }
          );
        }
        const fileBuffer = await fs.readFile(resolvedPath);
        return new NextResponse(fileBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `inline; filename="${filename}"`,
            'Cache-Control': 'private, max-age=3600',
          },
        });
      }

      return NextResponse.json({ error: 'No attachment found for this campaign' }, { status: 404 });
    }

    if (!filePath) {
      return NextResponse.json({ error: 'Missing path or campaignId parameter' }, { status: 400 });
    }

    const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads/resumes');
    const resolvedPath = path.resolve(filePath);

    // Prevent directory traversal attacks
    if (!resolvedPath.startsWith(uploadDir)) {
      return NextResponse.json({ error: 'Access denied: Path is outside upload directory' }, { status: 403 });
    }

    const fileBuffer = await fs.readFile(resolvedPath);
    const filename = path.basename(resolvedPath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
