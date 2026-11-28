import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { IconChevron } from './Icons';
import { Button, Tick } from './ui';
import { formatAmount, formatDeadlineLabel, formatLongDate, formatRange, formatWhen } from '../lib/format';
import { placedMembers, toWeekConfig } from '../lib/members';
import { sameName } from '../lib/errors';
import { cn } from '../lib/cn';
import { formatCountdown, getCyclePhase, getDeadline, getFocusedWeekIndex, getWeekWindow, } from '../lib/weeks';
import { useTontine } from '../tontine/context';
import { useTone } from './shell-tone';
function useNow() {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 15000);
        return () => window.clearInterval(id);
    }, []);
    return now;
}
export function WeekScreen() {
    const model = useTontine();
    const setTone = useTone();
    const now = useNow();
    const [params, setParams] = useSearchParams();
    const tontine = model.tontine;
    const placed = useMemo(() => placedMembers(model.members), [model.members]);
    const config = useMemo(() => (tontine ? toWeekConfig(tontine, placed.length) : null), [placed.length, tontine]);
    const payoutWeeks = useMemo(() => new Set(model.payouts.map((payout) => payout.week_index)), [model.payouts]);
    const focused = config ? getFocusedWeekIndex(config, now, payoutWeeks) : 0;
    const raw = params.get('s');
    const requested = raw == null ? Number.NaN : Number(raw);
    const index = placed.length === 0 ? 0 : Number.isInteger(requested) && requested >= 0 && requested < placed.length ? requested : focused;
    const week = config && placed.length > 0 ? getWeekWindow(config, index) : null;
    const deadline = config && placed.length > 0 ? getDeadline(config, index) : null;
    const beneficiary = placed[index];
    const paidIds = useMemo(() => {
        const ids = new Set();
        for (const payment of model.payments) {
            if (payment.week_index === index)
                ids.add(payment.member_id);
        }
        return ids;
    }, [index, model.payments]);
    const paidCount = placed.filter((member) => paidIds.has(member.id)).length;
    const complete = placed.length > 0 && paidCount === placed.length;
    const handed = model.payouts.find((payout) => payout.week_index === index) ?? null;
    const [celebrate, setCelebrate] = useState(false);
    useEffect(() => {
        setTone(complete ? 'good' : 'paper');
        return () => setTone('paper');
    }, [complete, setTone]);
    useEffect(() => {
        if (!complete || !tontine) {
            setCelebrate(false);
            return;
        }
        const key = `cauris:seen:${tontine.id}:${index}`;
        if (sessionStorage.getItem(key)) {
            setCelebrate(false);
            return;
        }
        setCelebrate(true);
        const mark = window.setTimeout(() => sessionStorage.setItem(key, '1'), 800);
        return () => window.clearTimeout(mark);
    }, [complete, index, tontine]);
    if (!tontine || !config)
        return null;
    if (placed.length === 0) {
        return (<section>
        <h2 className="num text-4xl leading-none">En attente d’un ordre</h2>
        <p className="mt-4 text-muted">
          Personne n’est encore placé dans la ronde. L’organisateur ajoute les membres et décide qui reçoit la cagnotte, semaine après semaine.
        </p>
      </section>);
    }
    if (!week || !deadline || !beneficiary)
        return null;
    const phase = getCyclePhase(config, now);
    const countdown = formatCountdown(deadline, now);
    function go(next) {
        setParams({ s: String(next) }, { replace: true });
    }
    return (<section>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="kicker">
            Semaine {index + 1} / {placed.length}
          </h2>
          <p className="mt-1">{formatRange(week.start, week.end)}</p>
        </div>
        <div className="flex">
          <Button variant="ghost" className="h-12 w-12 p-0" aria-label="Semaine précédente" disabled={index === 0} icon={<IconChevron direction="left"/>} onClick={() => go(index - 1)}/>
          <Button variant="ghost" className="h-12 w-12 p-0" aria-label="Semaine suivante" disabled={index >= placed.length - 1} icon={<IconChevron direction="right"/>} onClick={() => go(index + 1)}/>
        </div>
      </div>

      {phase === 'not-started' ? (<p className="mt-4 text-sm text-muted">La tontine commence le {formatLongDate(config.startDate)}.</p>) : null}
      {phase === 'ended' && index === placed.length - 1 ? (<p className="mt-4 text-sm text-muted">Toutes les semaines sont passées.</p>) : null}

      <p className="kicker mt-8">Bénéficiaire</p>
      <h3 className="num mt-2 text-[2.35rem] leading-[0.95] wrap-break-word">{beneficiary.name}</h3>

      <p className="num mt-6 text-[1.75rem] leading-none">{formatAmount(tontine.amount * placed.length, tontine.currency)}</p>
      <p className="mt-1 text-sm text-muted">
        {placed.length} × {formatAmount(tontine.amount, tontine.currency)}
      </p>

      {handed ? (<p className="mt-6">Remis {formatWhen(handed.paid_at)}.</p>) : (<div className="mt-6">
          <p className="text-sm text-muted">Au plus tard {formatDeadlineLabel(deadline)}</p>
          <p className={cn('num mt-1 text-[1.75rem] leading-none', countdown.overdue && 'text-stamp')}>{countdown.text}</p>
        </div>)}

      <div className="mt-8">
        <div className="flex items-baseline justify-between gap-3">
          <p className="kicker">Cotisations</p>
          <p className="num text-2xl" aria-live="polite">
            {paidCount}
            <span className="text-lg text-muted"> / {placed.length}</span>
          </p>
        </div>
        <div className="mt-2 h-1.5 bg-line" role="meter" aria-label="Cotisations reçues" aria-valuemin={0} aria-valuenow={paidCount} aria-valuemax={placed.length}>
          <div className={cn('bar-fill h-full', complete ? 'bg-good' : 'bg-stamp')} style={{ width: `${placed.length === 0 ? 0 : (paidCount / placed.length) * 100}%` }}/>
        </div>
      </div>

      {complete ? (<div className="mt-5 flex items-center gap-2 text-good-ink">
          <svg viewBox="0 0 22 22" className="h-5 w-5" aria-hidden="true">
            <path d="M4 11.5 L9 16.5 L18 6" fill="none" stroke="currentColor" strokeWidth="2" pathLength={28} className={celebrate ? 'check-draw' : undefined}/>
          </svg>
          <p>Toutes les cotisations sont là.</p>
        </div>) : null}

      {model.isAdmin ? (<div className="mt-6">
          {handed ? (<Button variant="ghost" loading={model.isPayoutPending(index)} onClick={() => model.togglePayout(index, false)}>
              Annuler la remise
            </Button>) : (<Button variant={complete ? 'secondary' : 'ghost'} loading={model.isPayoutPending(index)} onClick={() => model.togglePayout(index, true)}>
              Marquer la remise
            </Button>)}
        </div>) : null}

      <div className="mt-8">
        {model.isAdmin ? <p className="mb-2 text-sm text-muted">Touchez un nom pour cocher la cotisation.</p> : null}
        <ul>
          {placed.map((member) => {
            const paid = paidIds.has(member.id);
            const isBeneficiary = member.id === beneficiary.id;
            const struck = Boolean(handed && isBeneficiary);
            const you = model.selfName != null && sameName(model.selfName, member.name);
            const content = (<>
                <Tick on={paid}/>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate', struck && 'text-muted line-through decoration-2')}>
                    {member.name}
                    {you ? <span className="text-muted"> · vous</span> : null}
                  </span>
                  {isBeneficiary ? <span className="block text-sm text-muted">Bénéficiaire</span> : null}
                </span>
                <span className="text-sm">{paid ? 'Payé' : 'En attente'}</span>
              </>);
            return (<li key={member.id} className="ledger-line">
                {model.isAdmin ? (<Button variant="ghost" className="min-h-14 w-full justify-start gap-3 rounded-none border-x-0 border-b-0 border-t-line px-0 py-2 text-left" aria-pressed={paid} loading={model.isPaymentPending(member.id, index)} onClick={() => model.togglePayment(member.id, index, !paid)}>
                    {content}
                  </Button>) : (<div className="flex min-h-14 items-center gap-3 py-2">{content}</div>)}
              </li>);
        })}
        </ul>
      </div>
    </section>);
}
