const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const authenticationMiddleware = require('../middleware/authentication');

const router = express.Router();
const uploadDirectory = path.join(__dirname, '..', 'uploads');
const signingSecret = process.env.FILE_SIGNING_SECRET ||
  (process.env.NODE_ENV === 'production'
    ? ''
    : crypto.randomBytes(32).toString('hex'));
const fileUriPrefix = 'howl-file:';
const maxFileSize = '50mb';

if (process.env.NODE_ENV === 'production' && !signingSecret) {
  throw new Error('FILE_SIGNING_SECRET is required in production');
}

function requireFileSession(req, res, next) {
  return authenticationMiddleware(req, res, next);
}

function isFileId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function sign(fileId, expires) {
  return crypto
    .createHmac('sha256', signingSecret)
    .update(`${fileId}:${expires}`)
    .digest('hex');
}

function isValidSignature(fileId, expires, signature) {
  const expected = sign(fileId, expires);
  const supplied = Buffer.from(String(signature || ''), 'hex');
  const actual = Buffer.from(expected, 'hex');
  return supplied.length === actual.length && crypto.timingSafeEqual(supplied, actual);
}

router.post(
  '/',
  requireFileSession,
  express.raw({ type: () => true, limit: maxFileSize }),
  async (req, res) => {
    try {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'A non-empty file is required.' });
      }

      const fileId = crypto.randomUUID();
      const contentType = String(req.get('content-type') || 'application/octet-stream')
        .split(';')[0]
        .trim();
      let originalName = 'upload';
      try {
        originalName = decodeURIComponent(req.get('x-file-name') || originalName);
      } catch {
        return res.status(400).json({ error: 'Invalid file name.' });
      }

      await fs.mkdir(uploadDirectory, { recursive: true });
      const filePath = path.join(uploadDirectory, fileId);
      await fs.writeFile(filePath, req.body, { flag: 'wx' });
      try {
        await fs.writeFile(
          `${filePath}.json`,
          JSON.stringify({ contentType, originalName }),
          { flag: 'wx' }
        );
      } catch (error) {
        await fs.unlink(filePath).catch(() => {});
        throw error;
      }

      return res.status(201).json({ file_uri: `${fileUriPrefix}${fileId}` });
    } catch (error) {
      console.error('FILE UPLOAD ERROR', error);
      return res.status(500).json({ error: 'Could not store the uploaded file.' });
    }
  }
);

router.get('/signed-url', requireFileSession, async (req, res) => {
  const match = String(req.query.file_uri || '').match(/^howl-file:(.+)$/);
  const fileId = match?.[1];
  if (!fileId || !isFileId(fileId)) {
    return res.status(400).json({ error: 'Invalid file reference.' });
  }

  try {
    await fs.access(path.join(uploadDirectory, fileId));
    const expires = Date.now() + 5 * 60 * 1000;
    const signature = sign(fileId, expires);
    return res.json({
      signed_url: `/files/${fileId}?expires=${expires}&signature=${signature}`
    });
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'File not found.' });
    }
    console.error('FILE SIGNING ERROR', error);
    return res.status(500).json({ error: 'Could not create a file link.' });
  }
});

router.get('/:fileId', async (req, res) => {
  const { fileId } = req.params;
  const expires = Number(req.query.expires);
  if (
    !isFileId(fileId) ||
    !Number.isSafeInteger(expires) ||
    expires <= Date.now() ||
    !isValidSignature(fileId, expires, req.query.signature)
  ) {
    return res.status(403).json({ error: 'This file link is invalid or expired.' });
  }

  try {
    const filePath = path.join(uploadDirectory, fileId);
    const [contents, metadata] = await Promise.all([
      fs.readFile(filePath),
      fs.readFile(`${filePath}.json`, 'utf8').then(JSON.parse)
    ]);
    const inlineTypes = new Set([
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/bmp'
    ]);
    const inline = inlineTypes.has(metadata.contentType);
    const disposition = inline ? 'inline' : 'attachment';
    const encodedName = encodeURIComponent(metadata.originalName || 'download');

    res.set({
      'Content-Type': metadata.contentType || 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodedName}`,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.send(contents);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'File not found.' });
    }
    console.error('FILE READ ERROR', error);
    return res.status(500).json({ error: 'Could not read the file.' });
  }
});

module.exports = router;
