const path = require('node:path');
const multer = require('multer');

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error('Only PDF, DOC, and DOCX resume files are allowed.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

function hasValidMagicBytes(file) {
  const buf = file?.buffer;
  if (!buf || buf.length < 4) return false;
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext === '.pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    return buf[0] === 0x50 && buf[1] === 0x4b;
  }
  if (ext === '.doc') {
    return buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  }
  return false;
}

module.exports = function uploadResume(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) {
      if (req.file && !hasValidMagicBytes(req.file)) {
        const formatErr = new Error('File content does not match the declared resume format.');
        formatErr.status = 400;
        return next(formatErr);
      }
      return next();
    }
    if (err.code === 'LIMIT_FILE_SIZE') {
      err.status = 400;
      err.message = 'Resume file must be 5 MB or smaller.';
    } else if (!err.status) {
      err.status = 400;
    }
    return next(err);
  });
};
