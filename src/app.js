'use strict';

const express = require('express');
const db = require('./db');
const log = require('./log');
const { loadSettings } = require('./settings');
const { makeClock } = require('./clock');

const doorRepository = require('./doors/repository');
const { makeDoorService } = require('./doors/service');
const { makeDoorRouter } = require('./doors/router');

const { makeDropService } = require('./drops/service');
const { makeDropRouter } = require('./drops/router');

const parcelRepository = require('./parcels/repository');
const { makeParcelService } = require('./parcels/service');
const { makeParcelRouter } = require('./parcels/router');

const eventRepository = require('./events/repository');

const { makePickupService } = require('./pickups/service');
const { makePickupRouter } = require('./pickups/router');

const { makeLastRoute, errorHandler } = require('./errors/middleware');
const { Unavailable } = require('./errors');

function createApp(overrides = {}) {
  const { inTransaction } = db;
  const app = express();

  const settings = overrides.settings || loadSettings();
  const clock = overrides.clock || makeClock();

  const events = overrides.eventRepository || eventRepository;

  const doorService = makeDoorService({
    repository: doorRepository,
    parcels: parcelRepository,
    clock,
  });

  const dropService = makeDropService({
    doors: doorRepository,
    parcels: parcelRepository,
    events,
    settings,
    clock,
    inTransaction,
  });

  const parcelService = makeParcelService({
    repository: parcelRepository,
    events,
  });

  const pickupService = makePickupService({
    parcels: parcelRepository,
    doors: doorRepository,
    events,
    settings,
    clock,
    inTransaction,
  });

  app.use(log.requests);
  app.use(express.json());

  app.get('/openapi.json', (req, res) => {
    res.json({});
  });

  // Up only while the database answers: a container check can trust it.
  app.get('/healthz', async (req, res) => {
    await db.ping().catch(() => {
      throw new Unavailable();
    });
    res.json({ status: 'ok' });
  });

  // The live settings, read-only: what this app was started with.
  app.get('/settings', (req, res) => {
    res.json({
      freeWindowHours: settings.freeWindowHours,
      sizes: ['S', 'M', 'L'],
    });
  });

  app.use(makeDoorRouter(doorService));
  app.use(makeDropRouter(dropService));
  app.use(makeParcelRouter(parcelService));
  app.use(makePickupRouter(pickupService));

  app.use(makeLastRoute());
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
