'use strict';

const mongoose = require('mongoose');

/**
 * Opens Mongoose's default connection on the database the URI names,
 * then waits until every model's unique indexes exist.
 */
async function connect(uri) {
  await mongoose.connect(uri);
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init())
  );
}

async function disconnect() {
  await mongoose.disconnect();
}

/**
 * Runs work(session) in one MongoDB transaction.
 */
async function inTransaction(work) {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      result = await work(session);
    });

    return result;
  } finally {
    await session.endSession();
  }
}

/** Asks MongoDB whether it is there; rejects when it is not. */
async function ping() {
  await mongoose.connection.db.admin().ping();
}

module.exports = { connect, disconnect, inTransaction, ping };
