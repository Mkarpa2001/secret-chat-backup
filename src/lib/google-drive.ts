import { google } from "googleapis";
import { Readable } from "node:stream";

function getDriveClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Missing Google Drive OAuth environment variables.");
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  return google.drive({ version: "v3", auth: oauth2Client });
}

export async function uploadImageToDrive(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  uploadedBy?: string;
}) {
  const folderId = process.env.GOOGLE_DRIVE_BACKUP_FOLDER_ID;
  if (!folderId) {
    throw new Error(
      "Missing GOOGLE_DRIVE_BACKUP_FOLDER_ID environment variable.",
    );
  }

  if (!params.mimeType.startsWith("image/")) {
    throw new Error("Only image files are allowed for Drive backup.");
  }

  const drive = getDriveClient();

  const safeBaseName = params.fileName.replace(/[^\w.\-() ]+/g, "_");
  const prefix = params.uploadedBy
    ? `${params.uploadedBy.replace(/[^\w\-]+/g, "_")}_`
    : "";
  const finalName = `${Date.now()}_${prefix}${safeBaseName}`;

  const response = await drive.files.create({
    requestBody: {
      name: finalName,
      parents: [folderId],
    },
    media: {
      mimeType: params.mimeType,
      body: Readable.from(params.buffer),
    },
    fields: "id, name, webViewLink",
    supportsAllDrives: true,
  });

  return response.data;
}
