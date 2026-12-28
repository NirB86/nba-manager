import { standings } from '../../engine';
import { useCareer } from '../career-context';
import { href } from '../router';

interface Step {
  id: string;
  title: string;
  text: string;
  link: string;
  done: boolean;
}

/**
 * First-time guide on Home: what to do first, ticked off as you do it.
 * A GM runs the front office; a GM and coach also coaches games live.
 */
export function GettingStarted() {
  const { save, update } = useCareer();
  const guide = save.career.guide ?? { seen: [] };
  // Only in a career's first season (older careers never see it), until closed.
  if (guide.hidden || (save.history?.length ?? 0) > 0) return null;
  const me = save.career.teamId;
  const seen = new Set(guide.seen);
  const row = standings(save.league, save.season.games).find((r) => r.teamId === me);
  const played = (row?.w ?? 0) + (row?.l ?? 0) > 0 || (save.history?.length ?? 0) > 0;
  const coach = save.career.role === 'gm-coach';
  const steps: Step[] = [
    { id: 'roster', title: 'Meet your roster', text: 'Ratings, contracts and how happy each player is.', link: href('c', save.id, 'roster'), done: seen.has('roster') },
    { id: 'depth', title: 'Set starters and minutes', text: 'Roster → Depth chart. The coach follows it every game.', link: href('c', save.id, 'roster'), done: !!save.season.depth?.[me] },
    { id: 'money', title: 'Know your money', text: "Cap space, the tax line and the owner's budget.", link: href('c', save.id, 'finances'), done: seen.has('money') },
    { id: 'scout', title: 'Scout trades and the draft', text: 'Fit grades for every player, and next summer\u2019s prospects.', link: href('c', save.id, 'scouting'), done: seen.has('scout') || !!save.draftScouting },
    coach
      ? { id: 'live', title: 'Coach a game live', text: 'Play game → watch in 2D: call timeouts, change tactics, make subs.', link: href('c', save.id, 'home'), done: seen.has('live') || played }
      : { id: 'trade', title: 'Look at a trade', text: 'Build an offer and see what the other GM thinks.', link: href('c', save.id, 'trade'), done: seen.has('trade') || (save.season.trades ?? []).some((t) => t.teams.includes(me)) },
    { id: 'play', title: 'Play your first game', text: 'Play game, or sim a week. The season is 82 games.', link: href('c', save.id, 'home'), done: played },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  const mark = (id: string) => {
    if (seen.has(id)) return;
    update((s) => ({ ...s, career: { ...s.career, guide: { ...(s.career.guide ?? { seen: [] }), seen: [...(s.career.guide?.seen ?? []), id] } } }));
  };
  const hide = () => update((s) => ({ ...s, career: { ...s.career, guide: { ...(s.career.guide ?? { seen: [] }), hidden: true } } }));

  return (
    <section className="guide" aria-label="Getting started">
      <header className="guide-head">
        <div>
          <span className="guide-kicker">{coach ? 'GM and head coach' : 'General manager'} · Getting started</span>
          <h2>{allDone ? 'You are all set. Go win a title.' : 'Your first days in the job'}</h2>
        </div>
        <button type="button" className="btn btn-sm" onClick={hide}>
          {allDone ? 'Close' : 'Hide guide'}
        </button>
      </header>
      <div className="guide-bar" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount}>
        <i style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      <ol className="guide-steps">
        {steps.map((s) => (
          <li key={s.id} className={s.done ? 'done' : ''}>
            <a href={s.link} onClick={() => mark(s.id)}>
              <span className="guide-check" aria-hidden>
                {s.done ? '✓' : ''}
              </span>
              <span>
                <strong>{s.title}</strong>
                <small>{s.text}</small>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
