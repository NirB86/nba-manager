import { describe, expect, it } from 'vitest';
import { Rng, availablePlayers, rosterOf, rotation, simulateDay } from '../engine';
import { generateLeague } from '../engine/generator';
import { addMessage, INBOX_MAX, markAllRead } from '../storage/saves';
import { createCareer } from './career';
import { cannotMatch, matchOfferSheet } from './offseason';
import { maybePress } from './press';

const career = (seed = 111) => {
  const league = generateLeague({ seed });
  return createCareer(league, { teamId: league.teams[3]!.id, role: 'gm', simMode: 'quick', scouting: 'full', difficulty: 'normal' }, 'F');
};

describe('fixes from the second audit', () => {
  it('a player added after the depth chart was set gets real minutes', () => {
    const save = career();
    const me = save.career.teamId;
    const players = rosterOf(save.league, me).filter((p) => p.contract?.kind !== 'two-way');
    const star = players[0]!;
    const rest = players.slice(1);
    // The chart was set before the star arrived.
    const depth = { starters: rest.slice(0, 5).map((p) => p.id), bench: rest.slice(5).map((p) => p.id) };
    const rot = rotation(players, depth);
    const row = rot.find((r) => r.player.id === star.id)!;
    expect(row.targetMin).toBeGreaterThanOrEqual(15);
    expect(rot.indexOf(row)).toBeLessThan(8);
  });

  it('two-way players only play when the team is short-handed', () => {
    const save = career();
    const me = save.career.teamId;
    const avail = availablePlayers(save.league, save.season, me);
    expect(avail.some((p) => p.contract?.kind === 'two-way')).toBe(false);
    // Injure all but 8 standard players: two-way players are called up.
    const std = rosterOf(save.league, me).filter((p) => p.contract?.kind !== 'two-way');
    save.season.injuries = Object.fromEntries(std.slice(8).map((p) => [p.id, { type: 'Sprained ankle', gamesLeft: 5, total: 5, day: 0 }]));
    const short = availablePlayers(save.league, save.season, me);
    expect(short.some((p) => p.contract?.kind === 'two-way')).toBe(rosterOf(save.league, me).some((p) => p.contract?.kind === 'two-way'));
  });

  it('injured free agents heal over time', () => {
    const save = career();
    const fa = save.league.players.find((p) => !p.teamId)!;
    save.season.injuries = { [fa.id]: { type: 'Sprained ankle', gamesLeft: 3, total: 3, day: 0 } };
    const rng = new Rng(2);
    for (let d = 0; d < 8; d++) simulateDay(save.league, save.season, rng, () => false);
    expect(save.season.injuries[fa.id]).toBeUndefined();
  });

  it('cannot match an offer sheet with a full roster', () => {
    const save = career();
    const me = save.career.teamId;
    const fa = save.league.players.find((p) => !p.teamId)!;
    // Fill the roster to 15.
    let n = rosterOf(save.league, me).filter((p) => p.contract?.kind !== 'two-way').length;
    for (const p of save.league.players.filter((x) => !x.teamId && x.id !== fa.id)) {
      if (n >= 15) break;
      p.teamId = me;
      p.contract = { years: [{ season: save.league.meta.season, salary: 1_000_000 }], option: null, kind: 'minimum', noTrade: false, signedSeason: save.league.meta.season };
      n++;
    }
    save.offseason = { stage: 'free-agency', draftYear: save.league.meta.season, order: [], onClock: 0, prospects: [], made: [], faDay: 1, birdRights: { [fa.id]: me }, mleUsed: [], rfa: { [fa.id]: me }, offerSheets: [{ playerId: fa.id, teamId: save.league.teams[0]!.id, salary: 9_000_000, years: 3, day: 1 }] };
    expect(cannotMatch(save)).toMatch(/full/);
    expect(matchOfferSheet(save, fa.id)).toBe(save);
  });

  it('does not ask the same press question again right away', () => {
    const save = career();
    const me = save.career.teamId;
    // A long losing streak.
    save.season.games = save.season.games.filter((g) => g.home === me || g.away === me).slice(0, 6).map((g) => ({ ...g, hs: g.home === me ? 80 : 100, as: g.home === me ? 100 : 80 }));
    save.season.day = 10;
    maybePress(save, new Rng(1));
    expect(save.press?.topic).toBe('losing');
    save.press = null;
    save.season.day = 17;
    maybePress(save, new Rng(1));
    expect((save.press as { topic?: string } | null)?.topic ?? 'none').not.toBe('losing');
  });

  it('keeps the inbox to a limit and can mark everything read', () => {
    const save = career();
    for (let i = 0; i < INBOX_MAX + 40; i++) addMessage(save, { id: `m${i}`, from: 'Test', subject: `Message ${i}`, body: '', date: 'Day 1', read: i % 2 === 0 });
    expect(save.inbox.length).toBe(INBOX_MAX);
    expect(save.inbox[0]!.id).toBe(`m${INBOX_MAX + 39}`);
    const all = markAllRead(save);
    expect(all.inbox.every((m) => m.read)).toBe(true);
  });
});
