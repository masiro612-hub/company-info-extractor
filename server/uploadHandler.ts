import { Request, Response } from "express";
import multer from "multer";
import { storagePut } from "./storage";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 16 * 1024 * 1024, // 16MB
  },
});

export const uploadMiddleware = upload.single("file");

export async function handleUpload(req: Request, res: Response) {
  try {
    if (!req.file) {
      console.error("[Upload] No file in request");
      return res.status(400).json({ error: "ファイルがアップロードされていません" });
    }

    const file = req.file;
    const timestamp = Date.now();
    const filename = `audio/${timestamp}-${file.originalname}`;

    // MIMEタイプを正規化
    let mimetype = file.mimetype;
    const ext = file.originalname.split('.').pop()?.toLowerCase();
    
    // 拡張子からMIMEタイプを推定
    const mimeMap: Record<string, string> = {
      'mp3': 'audio/mpeg',
      'wav': 'audio/wav',
      'm4a': 'audio/mp4',
      'webm': 'audio/webm',
      'ogg': 'audio/ogg',
    };
    
    if (ext && mimeMap[ext]) {
      mimetype = mimeMap[ext];
    }

    console.log(`[Upload] Uploading file: ${filename}, size: ${file.size} bytes, original mimetype: ${file.mimetype}, normalized mimetype: ${mimetype}`);

    // S3にアップロード
    const result = await storagePut(filename, file.buffer, mimetype);

    console.log(`[Upload] Upload successful, URL: ${result.url}`);

    return res.json({ url: result.url });
  } catch (error) {
    console.error("Upload error:", error);
    return res.status(500).json({ error: "ファイルのアップロードに失敗しました" });
  }
}

