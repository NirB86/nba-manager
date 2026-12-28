import { describe, expect, it } from 'vitest';
import { Rng } from '../engine';
import { generateLeague } from '../engine/generator';
import { advance } from './advance';
import { createCareer } from './career';
import { simDraft, startOffseason } from './offseason';
import { assetLabel, completeDeal, tradesOpen, usedPickIds } from './trades';

describe('draft-day trades', () => {
  it('opens trades during the draft; a traded pick moves its slot and used picks are locked', async () => {
    const league = generateLeague({ seed: 131 });
    let save = createCareer(league, { teamId: league.teams[0]!.id, role: 'gm', simMode: 'quick', scouting: 'full', difficulty: 'normal' }, 'D');
    save = await advance(save, 'season-end');
    save = startOffseason(save, new Rng(2));
    const me = save.career.teamId;
    expect(tradesOpen(save).open).toBe(true);
    expect(tradesOpen(save).draft).toBe(true);
    // Let the draft run a few picks if we are not on the clock first, so some picks are used.
    const o = save.offseason!;
    if (o.order[o.onClock]!.teamId === me) save = simDraft(save, 'all', new Rng(3));
    const o2 = save.offseason!;
    const used = usedPickIds(save);
    expect(used.size).toBe(o2.onClock > 0 ? o2.order.slice(0, o2.onClock).filter((s) => s.pickId).length : 0);
    // Take the pick on the clock from the team that owns it, for one of our own later picks.
    const slot = o2.order[o2.onClock];
    if (!slot?.pickId || slot.teamId === me) return;
    const ours = save.league.draftPicks.find((k) => k.ownerTeamId === me && !used.has(k.id) && k.id !== slot.pickId)!;
    expect(assetLabel(save, { kind: 'pick', id: slot.pickId, from: slot.teamId, to: me })).toMatch(new RegExp(`#${slot.overall} pick`));
    save = completeDeal(save, { teams: [me, slot.teamId], moves: [{ kind: 'pick', id: slot.pickId, from: slot.teamId, to: me }, { kind: 'pick', id: ours.id, from: me, to: slot.teamId }] });
    expect(save.offseason!.order[save.offseason!.onClock]!.teamId).toBe(me);
  }, 90000);
});
