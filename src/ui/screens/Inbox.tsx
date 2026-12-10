import { INBOX_MAX, markAllRead } from '../../storage/saves';
import { useCareer } from '../career-context';
import { Card, Pill } from '../components';
import { href } from '../router';
import { PageHeader } from '../Shell';

/** Every message, newest first, with "mark all as read". */
export function Inbox() {
  const { save, update } = useCareer();
  const unread = save.inbox.filter((m) => !m.read).length;
  return (
    <>
      <PageHeader title="Inbox" subtitle={`${save.inbox.length} messages · ${unread} unread · the oldest are cleared after ${INBOX_MAX}`} back={href('c', save.id, 'home')} />
      <Card
        action={
          unread > 0 ? (
            <button type="button" className="btn btn-sm" onClick={() => update(markAllRead)}>
              Mark all as read
            </button>
          ) : (
            <Pill tone="good">All read</Pill>
          )
        }
      >
        <ul className="inbox inbox-full">
          {save.inbox.map((m) => (
            <li key={m.id} className={m.read ? '' : 'unread'}>
              <a href={href('c', save.id, 'home', m.id)}>
                <span className="inbox-from">
                  {m.from} <span className="muted small">· {m.date}</span>
                </span>
                <span className="inbox-subject">{m.subject}</span>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
