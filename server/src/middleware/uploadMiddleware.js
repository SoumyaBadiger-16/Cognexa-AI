import os from 'os';
import path from 'path';
import multer from 'multer';
import { httpError } from '../utils/httpError.js';
import { fileTypeFromMime } from '../services/documentService.js';

const uploadTempDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'cognexa-uploads', 'tmp')
  : 'uploads/tmp';

const upload = multer({
  dest: uploadTempDir,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (!fileTypeFromMime(file.mimetype, file.originalname)) return cb(httpError(400, 'Unsupported file type'));
    cb(null, true);
  }
});

export const uploadOne = upload.single('file');
