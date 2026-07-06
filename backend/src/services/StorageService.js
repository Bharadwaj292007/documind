const fs = require('fs');
const path = require('path');
const env = require('../config/env');

/**
 * StorageService defines the interface the rest of the app depends on.
 * This implementation is local-disk based. To swap in S3/GCS/etc, write a
 * class with the same three methods and change the export at the bottom.
 */
class LocalStorageService {
  constructor(baseDir = env.uploadDir) {
    this.baseDir = path.resolve(baseDir);
    if (!fs.existsSync(this.baseDir)) {
      fs.mkdirSync(this.baseDir, { recursive: true });
    }
  }

  // multer already wrote the file to disk; this just resolves the full path.
  resolvePath(filename) {
    return path.join(this.baseDir, filename);
  }

  async readBuffer(filename) {
    return fs.promises.readFile(this.resolvePath(filename));
  }

  async delete(filename) {
    const filePath = this.resolvePath(filename);
    if (fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  }
}

module.exports = new LocalStorageService();
module.exports.LocalStorageService = LocalStorageService;
