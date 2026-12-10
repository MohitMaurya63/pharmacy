const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

const ALLOWED_FOLDERS = new Set(['logos', 'avatars', 'medicines', 'prescriptions', 'purchases', 'signatures']);
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const EXT_MAP = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};

const getCloudinaryConfig = () => {
  const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = String(process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
};

const diskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = String(req.params.folder || '').toLowerCase();
    if (!ALLOWED_FOLDERS.has(folder)) {
      return cb(new Error('Invalid upload folder'));
    }
    const dir = path.join(__dirname, '..', 'uploads', folder);
    fs.mkdirSync(dir, { recursive: true });
    return cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

const memoryStorage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME.has(file.mimetype)) {
    return cb(new Error('Only PNG, JPG, JPEG, and WEBP images are allowed'));
  }
  return cb(null, true);
};

const uploadToDisk = multer({
  storage: diskStorage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter,
});

const uploadToMemory = multer({
  storage: memoryStorage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter,
});

const uploadBufferToCloudinary = async (file, folder, cfg) => {
  const timestamp = Math.floor(Date.now() / 1000);
  const cloudFolder = `pharmacy-pos/${folder}`;
  const signPayload = `folder=${cloudFolder}&timestamp=${timestamp}${cfg.apiSecret}`;
  const signature = crypto.createHash('sha1').update(signPayload).digest('hex');

  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || `upload${EXT_MAP[file.mimetype] || '.png'}`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', cloudFolder);
  form.append('signature', signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const data = await response.json();
  if (!response.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || 'Cloudinary upload failed');
  }
  return {
    url: data.secure_url,
    filename: data.public_id,
    storage: 'cloudinary',
  };
};

router.post('/:folder', protect, (req, res) => {
  const folder = String(req.params.folder || '').toLowerCase();
  if (!ALLOWED_FOLDERS.has(folder)) {
    return res.status(400).json({ message: 'Invalid upload folder' });
  }

  const cloudinaryCfg = getCloudinaryConfig();
  const middleware = (cloudinaryCfg ? uploadToMemory : uploadToDisk).single('image');

  middleware(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Image upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload' });
    }

    if (cloudinaryCfg) {
      try {
        const result = await uploadBufferToCloudinary(req.file, folder, cloudinaryCfg);
        return res.status(201).json(result);
      } catch (cloudErr) {
        return res.status(502).json({ message: cloudErr.message || 'Cloud image upload failed' });
      }
    }

    return res.status(201).json({
      url: `/uploads/${folder}/${req.file.filename}`,
      filename: req.file.filename,
      storage: 'local',
    });
  });
});

module.exports = router;
