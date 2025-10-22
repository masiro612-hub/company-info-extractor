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
      return res.status(400).json({ error: "ファイルがアップロードされていません" });
    }

    const file = req.file;
    const timestamp = Date.now();
    const filename = `audio/${timestamp}-${file.originalname}`;

    // S3にアップロード
    const result = await storagePut(filename, file.buffer, file.mimetype);

    return res.json({ url: result.url });
  } catch (error) {
    console.error("Upload error:", error);
    return res.status(500).json({ error: "ファイルのアップロードに失敗しました" });
  }
}

