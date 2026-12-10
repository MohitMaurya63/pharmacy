const fs = require('fs');
const path = require('path');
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

const storage = multer.diskStorage({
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

const upload = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new Error('Only PNG, JPG, JPEG, and WEBP images are allowed'));
    }
    return cb(null, true);
  },
});

router.post('/:folder', protect, (req, res) => {
  const folder = String(req.params.folder || '').toLowerCase();
  if (!ALLOWED_FOLDERS.has(folder)) {
    return res.status(400).json({ message: 'Invalid upload folder' });
  }

  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || 'Image upload failed' });
    }
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload' });
    }
    return res.status(201).json({
      url: `/uploads/${folder}/${req.file.filename}`,
      filename: req.file.filename,
    });
  });
});

module.exports = router;
