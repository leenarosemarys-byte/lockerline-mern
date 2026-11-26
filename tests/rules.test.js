'use strict';

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const { createApp } = require('../src/app');
const { testDatabase } = require('./helpers');

// Jest collects the test.each rows before any test runs, so the CSV is read now, synchronously.
const [header, ...lines] = fs.readFileSync(path.join(__dirname, 'rules.csv'), 'utf8').trim().split(/\r?\n/);
const keys = header.split(',');
const rows = lines.map((line) => Object.fromEntries(line.split(',').map((cell, i) => [keys[i], cell])));
const SIZES = { S: 20, M: 20, L: 8 };

const db = testDatabase('rules');
beforeAll(() => db.start());
afterAll(() => db.stop());

/**
 * Every door free again and no parcel or event: each row starts on a fresh wall.
 */
async function freshWall() {
  for (const name of ['parcels', 'events']) await mongoose.connection.collection(name).deleteMany({});
  await mongoose.connection.collection('doors').updateMany({}, { $set: { currentParcelId: null } });
}

/**
 * Runs one row with the free window set to `hours`; the answer to its action.
 */
async function run(row, hours) {
  await freshWall();
  let now = new Date('2026-09-25T13:10:00Z');
  const api = () => request(createApp({ settings: { ...db.settings, freeWindowHours: hours }, clock: { now: () => now } }));
  let code;

  for (const step of row.setup.split(';').filter(Boolean)) {
    const [what, arg] = step.split(' ');
    if (what === 'fill') {
      for (let i = 0; i < SIZES[arg]; i++) await api().post('/drops').send({ sizeClass: arg, flat: '302' });
    } else if (what === 'drop') {
      code = (await api().post('/drops').send({ sizeClass: 'M', flat: '302' })).body.code;
    } else if (what === 'pickup') {
      await api().post('/pickups').send({ code });
    } else if (what === 'advance') {
      now = new Date(now.getTime() + Number(arg) * 60 * 60 * 1000);
    }
  }

  const [action, a, b] = row.action.split(' ');
  return action === 'drop'
    ? api().post('/drops').send({ sizeClass: a, flat: b })
    : api().post('/pickups').send({ code: a || code });
}

describe.each([48, 24])('with a %i-hour free window', (hours) => {
  test.each(rows)('$case', async (row) => {
    const res = await run(row, hours);

    expect(res.status).toBe(Number(row[`status_${hours}`]));
    if (row[`type_${hours}`]) expect(res.body.type).toBe(row[`type_${hours}`]);
  });
});

test('going from 48 to 24 hours changes only rows tagged window', () => {
  const moved = rows.filter((r) => r.status_48 !== r.status_24 || r.type_48 !== r.type_24);

  expect(moved.length).toBeGreaterThan(0);
  expect(moved.every((r) => r.tag === 'window')).toBe(true);
});

test('GET /settings shows the window the app was given', async () => {
  const res = await request(createApp({
    settings: { ...db.settings, freeWindowHours: 24 },
    clock: { now: () => new Date() }
  }))
    .get('/settings');

  expect(res.body.freeWindowHours).toBe(24);
});