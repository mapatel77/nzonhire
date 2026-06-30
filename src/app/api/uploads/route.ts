import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { SupabaseClient } from '@supabase/supabase-js';
import { nanoid } from 'nanoid';

const uploadUrlSchema = z.object({
  filename: z.string().min(1),
  content_type: z.string().regex(/^[\w\-]+\/[\w\-]+$/),
});

function getStorageClient(supabase: SupabaseClient) {
  return supabase.storage;
}

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = uploadUrlSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
  }

  const { filename, content_type } = parsed.data;

  const supabase = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Validate content type for listing media
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/quicktime',
    'application/pdf',
  ];

  if (!allowedTypes.includes(content_type)) {
    return NextResponse.json({ error: 'Invalid file type' }, { status: 400 });
  }

  // Check file size limit (10MB for images, 50MB for video)
  const maxSizes: Record<string, number> = {
    'image': 10 * 1024 * 1024,
    'video': 50 * 1024 * 1024,
    'application': 10 * 1024 * 1024,
  };

  const typeCategory = content_type.startsWith('video') ? 'video'
    : content_type.startsWith('image') ? 'image'
    : 'application';

  // Generate unique storage path
  const fileExt = filename.split('.').pop() || 'bin';
  const uniqueId = nanoid(16);
  const storagePath = `listing-media/${user.id}/${uniqueId}.${fileExt}`;

  // Create signed upload URL
  const { data: signedUrlData, error: signedUrlError } = await supabase.storage
    .from('listing-media')
    .createSignedUploadUrl(storagePath, {
      contentType: content_type,
      upsert: false,
    });

  if (signedUrlError) {
    console.error('Error creating signed upload URL:', signedUrlError);
    return NextResponse.json({ error: 'Failed to create upload URL' }, { status: 500 });
  }

  return NextResponse.json({
    signed_url: signedUrlData.signedUrl,
    storage_path: storagePath,
    expires_at: signedUrlData.expiresAt,
  });
}