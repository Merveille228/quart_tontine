import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatRange } from '../lib/format';
import { placedMembers, toWeekConfig } from '../lib/members';
import { weekLabel } from '../lib/status';
import { cn } from '../lib/cn';
import { getActiveWeekIndex, getWeekWindow, toIsoDate } from '../lib/weeks';
import { useTontine } from '../tontine/context';
export function CalendarScreen() {
    const model = useTontine();
    const tontine = model.tontine;
    const placed = useMemo(() => placedMembers(model.members), [model.members]);
    const today = toIsoDate(new Date());
    if (!tontine)
        return null;
    if (placed.length === 0) {
        return (<section>
        <h2 className="num text-4xl leading-none">Calendrier</h2>
        <p className="mt-4 text-muted">Les semaines apparaîtront quand l’ordre des bénéficiaires sera posé.</p>
      </section>);
    }
    const config = toWeekConfig(tontine, placed.length);
    const active = getActiveWeekIndex(config, new Date());
    return (<section>
      <h2 className="num text-4xl leading-none">Calendrier</h2>
      <p className="mt-3 text-sm text-muted">Une ligne par semaine. Touchez pour ouvrir le détail.</p>
      <ul className="mt-6">
        {placed.map((member, index) => {
            const week = getWeekWindow(config, index);
            const ids = new Set(placed.map((person) => person.id));
            const paidCount = model.payments.filter((payment) => payment.week_index === index && ids.has(payment.member_id)).length;
            const handed = model.payouts.some((payout) => payout.week_index === index);
            const label = weekLabel({
                today,
                start: week.start,
                handed,
                complete: paidCount >= placed.length,
            });
            return (<li key={member.id} className="ledger-line">
              <Link to={`${model.path}/semaine?s=${index}`} className={cn('flex min-h-16 items-center gap-3 py-3', index === active && '-ml-3 border-l-2 border-stamp pl-3')}>
                <span className="num w-10 shrink-0 text-[1.7rem] leading-none">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0">
                  <span className="block text-sm text-muted">{formatRange(week.start, week.end)}</span>
                  <span className={cn('block truncate font-semibold', handed && 'text-muted line-through decoration-2')}>
                    {member.name}
                  </span>
                  <span className={cn('block text-sm', label === 'En cours' && 'text-stamp', label === 'Complète' && 'text-good', (label === 'À venir' || label === 'Remise faite') && 'text-muted')}>
                    {label}
                  </span>
                </span>
              </Link>
            </li>);
        })}
      </ul>
    </section>);
}
