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

module.exports = function uploadResume(req, res, next) {
  upload.single('resume')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      err.status = 400;
      err.message = 'Resume file must be 5 MB or smaller.';
    } else if (!err.status) {
      err.status = 400;
    }
    return next(err);
  });
};
