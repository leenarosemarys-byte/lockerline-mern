'use strict';

const { NoSuchFlat, NoDoorFree } = require('../errors');
const { wholeSecond, iso } = require('../time');
const { newCode, hashCode } = require('../parcels/codes');
const log = require('../log');

const TOWER = 'A';

function makeDropService({ doors, parcels, events, settings, clock, inTransaction }) {
  async function drop({ sizeClass, flat }) {
    const made = await inTransaction(async (session) => {
      const resident = await doors.residentExists(TOWER, flat, session);

      if (!resident) {
        throw new NoSuchFlat(flat);
      }

      const door = await doors.lowestFree(TOWER, sizeClass, session);

      if (!door) {
        const freeSizes = await doors.freeSizes(TOWER, session);
        throw new NoDoorFree(sizeClass, freeSizes);
      }

      const parcelId = await parcels.nextId(session);

      let code;
      let codeHash;

      do {
        code = newCode();
        codeHash = hashCode(code, settings.codeHashKey);
      } while (await parcels.codeHashWaiting(codeHash, session));

      const droppedAt = wholeSecond(clock.now());

      const codeExpiresAt = new Date(
        droppedAt.getTime() + settings.freeWindowHours * 60 * 60 * 1000
      );

      await parcels.insert({
        parcelId,
        towerId: TOWER,
        flat,
        sizeClass,
        doorId: door.no,
        droppedAt,
        codeHash,
        codeExpiresAt,
        codeUsedAt: null,
        collectedAt: null,
        dwellSeconds: null,
        state: 'holding',
      }, session);

      await doors.hold(TOWER, door.no, parcelId, session);

      await events.record({
        towerId: TOWER,
        parcelId,
        kind: 'dropped',
        at: droppedAt,
        data: {
          door: door.no,
          flat,
          sizeClass,
        },
      }, session);

      await events.record({
        towerId: TOWER,
        parcelId,
        kind: 'code_issued',
        at: droppedAt,
        data: {
          expiresAt: iso(codeExpiresAt),
        },
      }, session);

      return {
        parcelId,
        door: door.no,
        code,
        droppedAt: iso(droppedAt),
        codeExpiresAt: iso(codeExpiresAt),
      };
    });

    log.event('dropped', made.parcelId);
    log.event('code_issued', made.parcelId);
    return made;
  }

  return { drop };
}

module.exports = { makeDropService };
