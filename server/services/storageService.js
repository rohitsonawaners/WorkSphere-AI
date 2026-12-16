const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const RESUME_DIR = path.resolve(__dirname, '../uploads/resumes');

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

async function uploadToCloudinary(file) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'worksphere/resumes';

  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');

  const formData = new FormData();
  const blob = new Blob([file.buffer], { type: file.mimetype });
  formData.append('file', blob, file.originalname);
  formData.append('folder', folder);
  formData.append('timestamp', String(timestamp));
  formData.append('api_key', apiKey);
  formData.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
    { method: 'POST', body: formData }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Cloudinary upload failed: ${errText}`);
  }

  const data = await response.json();
  return {
    resumeUrl: data.secure_url,
    resumeFileKey: '',
    resumeOriginalName: file.originalname,
    resumeMimeType: file.mimetype,
  };
}

async function saveLocally(file) {
  await fs.mkdir(RESUME_DIR, { recursive: true });
  const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
  const safeKey = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.join(RESUME_DIR, safeKey);
  await fs.writeFile(targetPath, file.buffer);

  return {
    resumeUrl: '',
    resumeFileKey: safeKey,
    resumeOriginalName: file.originalname,
    resumeMimeType: file.mimetype,
  };
}

async function storeResumeFile(file) {
  if (!file) {
    return {
      resumeUrl: '',
      resumeFileKey: '',
      resumeOriginalName: '',
      resumeMimeType: '',
    };
  }
  if (isCloudinaryConfigured()) {
    return uploadToCloudinary(file);
  }
  return saveLocally(file);
}

function resolveLocalResumePath(fileKey) {
  if (!fileKey || fileKey.includes('..') || path.isAbsolute(fileKey)) {
    return null;
  }
  return path.join(RESUME_DIR, path.basename(fileKey));
}

module.exports = {
  storeResumeFile,
  resolveLocalResumePath,
  isCloudinaryConfigured,
};
