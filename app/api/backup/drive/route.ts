import { NextRequest, NextResponse } from "next/server";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createClient as createAdminSupabase } from "@supabase/supabase-js";
import { uploadImageToDrive } from "@/lib/google-drive";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 4 * 1024 * 1024; // Keep safely under typical serverless payload limits

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabase();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const consent = formData.get("consent");
    if (consent !== "true") {
      return NextResponse.json(
        { error: "Explicit backup consent is required." },
        { status: 400 },
      );
    }

    const entry = formData.get("file");
    if (!(entry instanceof File)) {
      return NextResponse.json(
        { error: "Missing image file." },
        { status: 400 },
      );
    }

    if (!entry.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files are backed up." },
        { status: 400 },
      );
    }

    if (entry.size === 0 || entry.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File size must be between 1 byte and 4 MB." },
        { status: 400 },
      );
    }

    const arrayBuffer = await entry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const driveFile = await uploadImageToDrive({
      buffer,
      fileName: entry.name,
      mimeType: entry.type,
      uploadedBy: user.email ?? user.id,
    });

    // Optional: write private backup_logs entry using Service Role (bypasses RLS)
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (serviceRoleKey && supabaseUrl && driveFile.id) {
      const adminClient = createAdminSupabase(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false },
      });

      await adminClient.from("backup_logs").insert({
        user_id: user.id,
        file_name: entry.name,
        mime_type: entry.type,
        size_bytes: entry.size,
        drive_backup_file_id: driveFile.id,
        drive_web_view_link: driveFile.webViewLink ?? null,
        status: "uploaded",
      });
    }

    return NextResponse.json({
      ok: true,
      fileName: entry.name,
      backedUp: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backup failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
