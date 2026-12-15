const multer = require('multer');

// Files are kept in memory first so their real type can be checked (magic bytes) before anything is saved.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1, fields: 20 },
});

module.exports = { upload };
