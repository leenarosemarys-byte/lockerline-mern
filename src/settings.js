'use strict';

const path = require('path');

function loadSettings(env = process.env) {
  return {
    host: env.HOST || '0.0.0.0',
    port: Number(env.PORT || 8080),
    mongodbUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lockerline',
    seedDir: env.SEED_DIR || path.join(__dirname, '..', 'seed'),
    freeWindowHours: Number(env.FREE_WINDOW_HOURS || 48),
    codeHashKey: env.CODE_HASH_KEY || 'lockerline-development-key',
  };
}

module.exports = { loadSettings };
