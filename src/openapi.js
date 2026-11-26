'use strict';

const { paths: doors } = require('./doors/docs');
const { paths: drops } = require('./drops/docs');
const { paths: pickups } = require('./pickups/docs');
const { paths: parcels } = require('./parcels/docs');
const { ok } = require('./docs');

const settings = {
  '/settings': {
    get: {
      tags: ['settings'],
      summary: 'The live settings, read-only',
      responses: { 200: ok('Current settings', { freeWindowHours: 48, sizes: ['S', 'M', 'L'] }) },
    },
  },
};

/** The OpenAPI 3 document served by /openapi.json and /docs. */
const document = {
  openapi: '3.0.3',
  info: {
    title: 'LockerLine API',
    version: '1.0.0',
    description: 'A parcel locker API.',
  },
  tags: [
    { name: 'doors', description: 'The locker wall' },
    { name: 'drops', description: 'Courier parcel drops' },
    { name: 'pickups', description: 'Resident parcel pickups' },
    { name: 'parcels', description: 'Parcel records and events' },
    { name: 'settings', description: 'What the app was started with' },
  ],
  paths: {
    ...doors,
    ...drops,
    ...pickups,
    ...parcels,
    ...settings,
  },
};

module.exports = { document };