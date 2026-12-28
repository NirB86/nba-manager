import { useState } from 'react';
import { CAP_STATUS_LABEL, availablePlayers, capStatus, rotation, displayRating, rosterOf, playerOverall, teamPayroll, teamRating, type GameResult, type ImageCredit, type Player, type ScheduledGame } from '../../engine';
import { dateLabel, advance, advanceToGameDay, finishLiveGame, lastUserGame, nextUserGame, type AdvanceTarget, type Progress } from '../../game/advance';
import { allStarDay } from '../../game/awards';
import { acceptJob, declineOffers, financeView } from '../../game/finance';
import { answerPress } from '../../game/press';
import { ArenaBackdrop } from '../ArenaScene';
import { GettingStarted } from './GettingStarted';
import { notify } from '../notify';
import { ownerExpectation } from '../../game/career';
import { conferenceRank, leagueWire, ownerMood } from '../../game/news';
import { morale, MORALE_LABEL, type MoraleLevel } from '../../game/morale';
import { addMessage, markAllRead, type SaveGame } from '../../storage/saves';
import { useCareer } from '../career-context';
import { photoSrc, Card, MoodPill, Pill, PlayerPhoto, TeamBadge, LeagueLogo } from '../components';
import { money } from '../format';
import { href } from '../router';
import { PageHeader } from '../Shell';
import { GameRecap } from './GameRecap';
import { GameCast, WatchChooser, type WatchMode } from './GameCast';
import { OfferCard } from './OfferCard';
import { recordOf, teamById } from './Season';

/** Official headshots are transparent cut-outs: they can stand on a coloured panel. */
const isCutout = (photo?: ImageCredit) => photo?.source === 'NBA.com';

/** The team's best player, for the matchup board. */
function starOf(save: SaveGame, teamId: string): Player | undefined {
  return rosterOf(save.league, teamId).filter((p) => !save.season.injuries?.[p.id]).sort((a, b) => playerOverall(b) - playerOverall(a))[0];
}

const ROUND = ['Play-in', 'First round', 'Conference semis', 'Conference finals', 'NBA Finals'];

function boardLabel(save: SaveGame, game: ScheduledGame | null): string {
  const s = save.season;
  if (s.phase === 'playoffs') {
    const series = s.series.find((x) => x.winner === null && (x.top.teamId === save.career.teamId || x.bottom.teamId === save.career.teamId));
    if (series) {
      const mineTop = series.top.teamId === save.career.teamId;
      const [a, b] = mineTop ? series.wins : [series.wins[1], series.wins[0]];
      return `${ROUND[series.round]} · ${series.bestOf > 1 ? `Game ${series.games.length + 1} · ${a === b ? `Tied ${a}-${b}` : a > b ? `Lead ${a}-${b}` : `Trail ${a}-${b}`}` : 'Win or go home'}`;
    }
  }
  if (!game) return s.phase === 'done' ? 'Season complete' : 'Final';
  return `${game.home === save.career.teamId ? 'Home' : 'Away'} · Day ${s.day + 1}`;
}

function MatchupBoard() {
  const { save, update } = useCareer();
  const [busy, setBusy] = useState<Progress | null>(null);
  const next = nextUserGame(save);
  const last = lastUserGame(save);
  const game = next ?? last;
  const phase = save.season.phase;

  const [recap, setRecap] = useState<string | null>(null);
  const [chooser, setChooser] = useState(false);
  const [cast, setCast] = useState<{ save: SaveGame; gameId: string; homeId: string; awayId: string; mode: WatchMode } | null>(null);

  /** Play game: instantly, or in 2D (asking first when the career is set to ask). */
  const playGame = () => {
    const sim = save.career.simMode;
    // A live game you left part-way (reload, closed app) is finished without you: it cannot be restarted.
    if (save.liveGame && save.liveGame === nextUserGame(save)?.id) {
      update((s) => {
        const next = { ...s, inbox: [...s.inbox] };
        addMessage(next, { id: `left-${s.liveGame}`, from: 'Head coach', subject: 'We finished the game without you', body: 'You left the live game before the final buzzer, so the rest of it was played out. A live game cannot be started over.', date: dateLabel(s.season), read: false });
        return next;
      });
      void run('next-game');
      return;
    }
    if (sim === 'ask') setChooser(true);
    else if (sim === 'watch') void watch(save.career.watchMode ?? 'full');
    else void run('next-game');
  };
  const pick = (mode: WatchMode | 'instant', remember: boolean) => {
    setChooser(false);
    if (remember) update((s) => ({ ...s, career: { ...s.career, simMode: mode === 'instant' ? 'quick' : 'watch', watchMode: mode === 'instant' ? s.career.watchMode : mode } }));
    if (mode === 'instant') void run('next-game');
    else void watch(mode);
  };
  /** Live game: play the other games up to game day, then you watch and coach yours. */
  const watch = async (mode: WatchMode) => {
    setBusy({ done: 0, total: 1, label: 'Tip-off…' });
    try {
      const ready = await advanceToGameDay(save);
      update(() => ready);
      const g = nextUserGame(ready);
      if (!g) return;
      // Remember the game is under way, so leaving it does not allow a do-over.
      update(() => ({ ...ready, liveGame: g.id }));
      setRecap(null);
      setCast({ save: ready, gameId: g.id, homeId: g.home, awayId: g.away, mode });
    } finally {
      setBusy(null);
    }
  };
  const finishLive = async (result: GameResult) => {
    if (!cast) return;
    const done = await finishLiveGame(cast.save, cast.gameId, result);
    update(() => ({ ...done, liveGame: undefined }));
    setRecap(cast.gameId);
    setCast(null);
  };

  const run = async (target: AdvanceTarget) => {
    setBusy({ done: 0, total: 1, label: 'Starting…' });
    try {
      const result = await advance(save, target, setBusy);
      update(() => ({ ...result, liveGame: undefined }));
      if (target !== 'next-game') {
        const fresh = result.inbox.filter((m) => !m.read && !save.inbox.some((x) => x.id === m.id));
        notify('Simulation finished', fresh[0] ? `${fresh[0].subject}${fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ''}` : dateLabel(result.season));
      }
      // Show the game you just played (Play game), not the whole week.
      if (target === 'next-game') {
        const played = lastUserGame(result);
        if (played && played.id !== last?.id && result.season.boxScores[played.id]) setRecap(played.id);
      } else setRecap(null);
    } finally {
      setBusy(null);
    }
  };

  /** Big faded logo and the star player's cut-out behind each half of the board. */
  const art = (teamId: string, right: boolean) => {
    const t = teamById(save, teamId);
    const star = starOf(save, teamId);
    return (
      <>
        {t?.logo && <img className={`matchup-watermark ${right ? 'right' : 'left'}`} src={t.logo.url} alt="" />}
        {star && isCutout(star.photo) && <img className={`matchup-star ${right ? 'right' : 'left'}`} src={star.photo!.url} alt={`${star.firstName} ${star.lastName}`} />}
      </>
    );
  };

  const side = (teamId: string, right: boolean, score?: number) => {
    const t = teamById(save, teamId);
    if (!t) return null;
    return (
      <div className={`matchup-team ${right ? 'right' : ''}`}>
        <TeamBadge team={t} size={54} />
        <span className="display">{t.name}</span>
        {score !== undefined ? <span className="matchup-score">{score}</span> : <span className="meta">{recordOf(save, teamId)} · OVR {teamRating(save.league, teamId)}</span>}
      </div>
    );
  };

  const home = game ? teamById(save, game.home) : undefined;
  const away = game ? teamById(save, game.away) : undefined;
  const style = { ['--home' as string]: home?.colors.primary, ['--away' as string]: away?.colors.primary };

  return (
    <>
    {chooser && <WatchChooser save={save} onPick={pick} onCancel={() => setChooser(false)} />}
    {cast && <GameCast save={cast.save} homeId={cast.homeId} awayId={cast.awayId} mode={cast.mode} onFinish={(r) => void finishLive(r)} />}
    {recap && <GameRecap save={save} gameId={recap} onClose={() => setRecap(null)} />}
    <section className="matchup">
      <div className="matchup-head">
        <span className="strap">
          {next && <span className="live-dot" />}
          {next ? `Next game · ${boardLabel(save, next)}` : boardLabel(save, game)}
        </span>
        <LeagueLogo image={save.league.meta.logo} />
      </div>
      {game && (
        <div className="matchup-board" style={style}>
          {art(game.away, false)}
          {art(game.home, true)}
          {side(game.away, false, next ? undefined : game.as)}
          <span className="matchup-vs">{next ? '@' : 'FINAL'}</span>
          {side(game.home, true, next ? undefined : game.hs)}
        </div>
      )}
      {phase !== 'done' ? (
        <>
          <button className="btn btn-primary btn-lg matchup-play" type="button" disabled={!!busy} onClick={() => (next && save.season.phase !== 'done' ? playGame() : void run('next-game'))}>
            {next ? 'Play game' : 'Continue'}
          </button>
          <div className="matchup-row">
            <button type="button" disabled={!!busy} onClick={() => void run('week')}>
              Sim week
            </button>
            {phase === 'regular' && (
              <button type="button" disabled={!!busy} onClick={() => void run('regular-end')}>
                Sim to playoffs
              </button>
            )}
            <button type="button" disabled={!!busy} onClick={() => void run('season-end')}>
              Sim season
            </button>
          </div>
          {busy && (
            <div className="sim-progress" role="status">
              <div className="sim-bar">
                <span style={{ width: `${Math.min(100, (busy.done / busy.total) * 100)}%` }} />
              </div>
              <span className="small muted">Simulating · {busy.label}</span>
            </div>
          )}
        </>
      ) : save.career.fired ? (
        <a className="btn btn-primary btn-lg matchup-play" href="#job-offers">
          See your job offers
        </a>
      ) : (
        <a className="btn btn-primary btn-lg matchup-play" href={href('c', save.id, 'offseason')}>
          {save.offseason ? (save.offseason.stage === 'draft' ? 'Back to the draft' : 'Back to free agency') : 'Start the offseason'}
        </a>
      )}
      {last && save.season.boxScores[last.id] && (
        <div className="matchup-foot">
          <a href={href('c', save.id, 'game', last.id)}>Last game box score ›</a>
          <a href={href('c', save.id, 'schedule')}>Schedule ›</a>
        </div>
      )}
    </section>
    </>
  );
}

/** Team mood at a glance, and who is unhappy. */
function LockerRoom() {
  const { save } = useCareer();
  const players = rosterOf(save.league, save.career.teamId).filter((p) => p.contract?.kind !== 'two-way');
  const moods = players.map((p) => ({ p, m: morale(save, p) }));
  const order: MoraleLevel[] = ['thrilled', 'happy', 'content', 'unhappy', 'angry'];
  const count = (l: MoraleLevel) => moods.filter((x) => x.m.level === l).length;
  const upset = moods.filter((x) => x.m.level === 'unhappy' || x.m.level === 'angry');
  return (
    <section className="locker">
      <div className="section-head">
        <h2>Locker room</h2>
        {(() => {
          const e = save.season.moraleEdge?.[save.career.teamId];
          if (!e) return null;
          return (
            <span className={`small ${e > 0 ? 'good-text' : 'bad-text'}`} title="Team morale (and your head coach's motivation) affects shooting in every game. Updated weekly.">
              Chemistry {e > 0 ? '+' : ''}{(e * 100).toFixed(1)}% shooting
            </span>
          );
        })()}
      </div>
      <div className="locker-bar" role="img" aria-label={order.map((l) => `${count(l)} ${MORALE_LABEL[l].toLowerCase()}`).join(', ')}>
        {order.map((l) => (count(l) ? <span key={l} className={`mood-${l}`} style={{ flex: count(l) }} /> : null))}
      </div>
      <div className="locker-legend">
        {order.map((l) => (count(l) ? <MoodPill key={l} level={l} label={`${count(l)} ${MORALE_LABEL[l]}`} /> : null))}
      </div>
      {upset.length > 0 && (
        <ul className="locker-upset">
          {upset.map(({ p, m }) => (
            <li key={p.id}>
              <a href={href('c', save.id, 'player', p.id)}>
                <strong>{p.firstName} {p.lastName}</strong> · {m.reasons.find((r) => r.effect < 0)?.text ?? MORALE_LABEL[m.level]}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Ticker() {
  const { save } = useCareer();
  const items = leagueWire(save);
  return (
    <div className="ticker" aria-label="League news">
      <span className="ticker-label">League wire</span>
      <div className="ticker-track">
        {[...items, ...items].map((t, i) => (
          <span key={i} aria-hidden={i >= items.length} className={t.startsWith('Rumor') ? 'rumor' : ''}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Home({ messageId }: { messageId?: string }) {
  const { save, update } = useCareer();
  const { league, career } = save;
  const team = league.teams.find((t) => t.id === career.teamId);
  if (!team) return null;
  const season = league.meta.season;
  const roster = rosterOf(league, team.id).filter((p) => p.contract?.kind !== 'two-way');
  const payroll = teamPayroll(league, team.id, season);
  const status = capStatus(league.settings, payroll);
  const mood = ownerMood(save);
  const open = save.inbox.find((m) => m.id === messageId);
  const last = lastUserGame(save);
  const started = save.season.games.some((g) => g.hs !== undefined);

  const markRead = (id: string) => update((s) => ({ ...s, inbox: s.inbox.map((m) => (m.id === id ? { ...m, read: true } : m)) }));

  if (open) {
    if (!open.read) queueMicrotask(() => markRead(open.id));
    return (
      <>
        <PageHeader title={open.subject} subtitle={`${open.from} · ${open.date}`} back={href('c', save.id, 'home')} />
        <Card>
          <p className="message-body">{open.body}</p>
        </Card>
        {open.offerId && <OfferCard offerId={open.offerId} />}
      </>
    );
  }

  const lastResult = (() => {
    if (!last) return null;
    const home = last.home === team.id;
    const mine = (home ? last.hs : last.as) ?? 0;
    const theirs = (home ? last.as : last.hs) ?? 0;
    return { won: mine > theirs, mine, theirs, opp: teamById(save, home ? last.away : last.home) };
  })();

  const headline = save.inbox.find((m) => !m.read) ?? save.inbox[0];
  // Starting five: what the coach will start tonight (your depth chart, injured and holdout players skipped).
  const five = rotation(availablePlayers(league, save.season, team.id), save.season.depth?.[team.id])
    .filter((r) => r.starter)
    .map((r) => r.player);
  const hurt = roster.filter((p) => save.season.injuries?.[p.id]);
  const short = roster.length < league.settings.rosterMin && !save.offseason;

  return (
    <div className="home-arena">
      <ArenaBackdrop />
      <MatchupBoard />
      <Ticker />
      {short && (
        <a className="notice short-roster" href={href('c', save.id, 'league')}>
          <strong>Only {roster.length} players under contract.</strong> Teams need at least {league.settings.rosterMin}: sign free agents (League → Free agents). Your assistant fills the roster with minimum deals at training camp.
        </a>
      )}
      <GettingStarted />
      <JobOffers />
      <PressCard />

      {headline && (
        <a className="headline" href={href('c', save.id, 'home', headline.id)}>
          <span className="headline-tag">{headline.read ? 'Inbox' : 'New'}</span>
          <span className="headline-text">{headline.subject}</span>
        </a>
      )}

      <div className="mini-cards">
        <a className="mini-card" href={href('c', save.id, 'league')}>
          <span className="label">Record</span>
          <span className="display">{recordOf(save, team.id)}</span>
          <span className="sub">{started ? conferenceRank(save, team.id) : 'Season tips off soon'}</span>
        </a>
        <a className="mini-card" href={href('c', save.id, 'schedule')}>
          <span className="label">Last game</span>
          {lastResult ? (
            <>
              <span className="display">
                <span className={lastResult.won ? 'tone-good' : 'tone-bad'}>{lastResult.won ? 'W' : 'L'}</span> {lastResult.mine}-{lastResult.theirs}
              </span>
              <span className="sub">vs {lastResult.opp?.name}</span>
            </>
          ) : (
            <>
              <span className="display">—</span>
              <span className="sub">Opening night</span>
            </>
          )}
        </a>
        <div className="mini-card">
          <span className="label">Owner</span>
          <span className={`display tone-${mood.tone}`}>{mood.mood.toUpperCase()}</span>
          <span className="sub">{mood.goal}</span>
        </div>
        <a className="mini-card" href={href('c', save.id, 'finances')}>
          <span className="label">Payroll</span>
          <span className="display">{money(payroll)}</span>
          <span className="sub">{CAP_STATUS_LABEL[status]}</span>
        </a>
      </div>

      <div className="section-head">
        <h2>Starting lineup</h2>
        <a className="small" href={href('c', save.id, 'roster')}>
          Full roster ›
        </a>
      </div>
      {hurt.length > 0 && (
        <p className="injury-line">
          <strong>Injured:</strong>{' '}
          {hurt.map((p, k) => (
            <span key={p.id}>
              {k > 0 && ', '}
              <a href={href('c', save.id, 'player', p.id)}>{p.lastName}</a> ({save.season.injuries![p.id]!.type.toLowerCase()}, {save.season.injuries![p.id]!.gamesLeft >= 60 ? 'season' : `${save.season.injuries![p.id]!.gamesLeft} g`})
            </span>
          ))}
        </p>
      )}
      <div className="lineup-cards">
        {five.map((p) => (
          <a key={p.id} className="lineup-card" href={href('c', save.id, 'player', p.id)}>
            <span className="lc-art">
              <span className="lc-num" aria-hidden="true">{p.jersey}</span>
              {team.logo && <img className="lc-logo" src={team.logo.url} alt="" />}
              {isCutout(p.photo) ? (
                <img className="lc-cutout" src={photoSrc(p.photo!.url, 'md')} alt="" loading="lazy" decoding="async" />
              ) : (
                <span className="lc-face">
                  <PlayerPhoto photo={p.photo} number={p.jersey} colors={team.colors} />
                </span>
              )}
              <span className="lc-ovr">{displayRating(playerOverall(p))}</span>
            </span>
            <span className="lc-name">
              <small>{p.firstName}</small>
              {p.lastName}
            </span>
            <span className="lc-pos">
              {p.position} · #{p.jersey}
            </span>
          </a>
        ))}
      </div>

      <LockerRoom />
      <SeasonHonors />

      <Card
        title="Inbox"
        action={
          <span className="inbox-actions">
            <Pill tone="accent">{save.inbox.filter((m) => !m.read).length} new</Pill>
            {save.inbox.some((m) => !m.read) && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => update(markAllRead)}>
                Mark all read
              </button>
            )}
          </span>
        }
      >
        <ul className="inbox">
          {save.inbox.slice(0, 8).map((m) => (
            <li key={m.id} className={m.read ? '' : 'unread'}>
              <a href={href('c', save.id, 'home', m.id)}>
                <span className="inbox-from">{m.from}</span>
                <span className="inbox-subject">{m.subject}</span>
              </a>
            </li>
          ))}
        </ul>
        {save.inbox.length > 8 && (
          <a className="inbox-all" href={href('c', save.id, 'inbox')}>
            All messages ({save.inbox.length}) ›
          </a>
        )}
      </Card>
    </div>
  );
}

/** All-Star Game result, the season's awards and the owner's grade, once they exist. */
function SeasonHonors() {
  const { save } = useCareer();
  const { league, season } = save;
  const as = season.allStar;
  const a = season.awards;
  const review = save.career.reviews?.find((r) => r.season === league.meta.season);
  const player = (id: string | null | undefined) => (id ? league.players.find((p) => p.id === id) : undefined);
  const link = (id: string | null | undefined) => {
    const p = player(id);
    if (!p) return <span className="muted">—</span>;
    const t = league.teams.find((x) => x.id === p.teamId);
    return (
      <a className="row-link" href={href('c', save.id, 'player', p.id)}>
        {p.firstName} {p.lastName} <span className="muted small">{t?.abbrev}</span>
      </a>
    );
  };
  if (!as && !a) {
    if (season.phase !== 'regular') return null;
    const left = allStarDay(season) - season.day;
    return left > 0 ? <p className="muted small honors-soon">All-Star Game in {left} day{left === 1 ? '' : 's'}.</p> : null;
  }
  const confName = (id: string) => league.conferences.find((c) => c.id === id)?.name ?? id;
  return (
    <Card title="Season honors" className="honors-card" action={review && <Pill tone={review.grade.startsWith('A') ? 'good' : review.grade === 'B' ? 'accent' : review.grade === 'C' ? 'neutral' : 'bad'}>Owner grade {review.grade}</Pill>}>
      <dl className="honors-list">
        {a && (
          <>
            <dt>MVP</dt>
            <dd>{link(a.mvp)}</dd>
            {a.finalsMvp && (
              <>
                <dt>Finals MVP</dt>
                <dd>{link(a.finalsMvp)}</dd>
              </>
            )}
            <dt>Rookie of the Year</dt>
            <dd>{link(a.roy)}</dd>
            <dt>Sixth Man</dt>
            <dd>{link(a.sixth)}</dd>
            <dt>Defensive Player</dt>
            <dd>{link(a.dpoy)}</dd>
          </>
        )}
        {as && (
          <>
            <dt>All-Star Game</dt>
            <dd>
              {Object.entries(as.score)
                .map(([c, pts]) => `${confName(c)} ${pts}`)
                .join(' – ')}{' '}
              · MVP {link(as.mvp)}
            </dd>
          </>
        )}
      </dl>
      {a && (
        <details className="allnba">
          <summary>All-NBA teams</summary>
          {a.allNba.map((t, i) => (
            <p key={i} className="small">
              <strong>{['1st', '2nd', '3rd'][i]}:</strong>{' '}
              {t.map((id, k) => (
                <span key={id}>
                  {k > 0 && ', '}
                  {link(id)}
                </span>
              ))}
            </p>
          ))}
        </details>
      )}
    </Card>
  );
}

/** Offers to run another team: after being fired (pick one), or interest after a great season. */
function JobOffers() {
  const { save, update } = useCareer();
  const offers = save.jobOffers ?? [];
  if (!offers.length || save.offseason) return null;
  const fired = !!save.career.fired;
  const conf = financeView(save).confidence;
  return (
    <section id="job-offers" className={`card job-offers ${fired ? 'fired' : ''}`}>
      <header className="card-head">
        <h2>{fired ? 'You have been fired' : 'Job interest'}</h2>
      </header>
      <p className="small">
        {fired
          ? `The owner lost faith (confidence ${Math.round(conf)}/100). These teams want you to run their club. Pick one to keep your career going.`
          : 'Another club wants to hire you. Take the job before the offseason starts, or stay put.'}
      </p>
      <ul className="job-list">
        {offers.map((o) => {
          const t = save.league.teams.find((x) => x.id === o.teamId);
          if (!t) return null;
          const exp = ownerExpectation(save.league, t.id);
          const roster = rosterOf(save.league, t.id).filter((p) => p.contract?.kind !== 'two-way');
          const star = [...roster].sort((a, b) => playerOverall(b) - playerOverall(a))[0];
          return (
            <li key={o.teamId}>
              <TeamBadge team={t} size={40} />
              <span>
                <strong>
                  {t.city} {t.name}
                </strong>
                <br />
                <span className="muted small">
                  Rating {teamRating(save.league, t.id)} · {t.market} market{star ? ` · best player ${star.firstName} ${star.lastName} (${displayRating(playerOverall(star))})` : ''}
                </span>
                <br />
                <span className="small">Goal: {exp.goal}</span>
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => update((s) => acceptJob(s, o.teamId))}>
                Take the job
              </button>
            </li>
          );
        })}
      </ul>
      {!fired && (
        <button type="button" className="btn btn-sm" onClick={() => update((s) => declineOffers(s))}>
          Stay with my team
        </button>
      )}
    </section>
  );
}

/** The media wants an answer: what you say moves morale and the owner. */
function PressCard() {
  const { save, update } = useCareer();
  const pc = save.press;
  if (!pc || pc.season !== save.league.meta.season || pc.expires < save.season.day) return null;
  const p = pc.playerId ? save.league.players.find((x) => x.id === pc.playerId) : undefined;
  return (
    <section className="card press-card">
      <header className="card-head">
        <h2>Press conference</h2>
        <span className="muted small">{pc.expires - save.season.day} days to answer</span>
      </header>
      <p className="press-q">
        <span className="press-mic" aria-hidden>
          🎤
        </span>
        {pc.question}
      </p>
      <div className="press-answers">
        {pc.answers.map((a, i) => (
          <button key={i} type="button" className="btn press-answer" onClick={() => update((s) => answerPress(s, i))}>
            {a.label}
            <span className="press-effects">
              {[a.team ? `Team ${a.team > 0 ? '▲' : '▼'}` : '', a.player && p ? `${p.lastName} ${a.player > 0 ? '▲' : '▼'}` : '', a.owner ? `Owner ${a.owner > 0 ? '▲' : '▼'}` : '']
                .filter(Boolean)
                .join(' · ')}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
