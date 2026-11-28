import { useState } from 'react';
import { placedMembers, waitingMembers } from '../lib/members';
import { copyText, shareOrCopy } from '../lib/share';
import { cn } from '../lib/cn';
import { useTontine } from '../tontine/context';
import { Button } from './ui';
export function MembersScreen() {
    const model = useTontine();
    const tontine = model.tontine;
    const [feedback, setFeedback] = useState(null);
    if (!tontine)
        return null;
    const placed = placedMembers(model.members);
    const waiting = waitingMembers(model.members);
    const served = new Set(model.payouts.map((payout) => payout.week_index));
    const url = model.example ? `${window.location.origin}/exemple` : `${window.location.origin}/t/${tontine.slug}`;
    async function share() {
        const result = await shareOrCopy(url, tontine?.name ?? 'Cauris');
        if (result === 'shared')
            setFeedback('Lien partagé.');
        else if (result === 'copied')
            setFeedback('Lien copié.');
        else if (result === 'failed')
            setFeedback('La copie automatique a échoué. Sélectionnez le lien ci-dessous.');
        else
            setFeedback(null);
    }
    async function copy() {
        const result = await copyText(url);
        setFeedback(result === 'copied' ? 'Lien copié.' : 'La copie automatique a échoué. Sélectionnez le lien ci-dessous.');
    }
    return (<section>
      <h2 className="num text-4xl leading-none">Membres</h2>
      <p className="mt-3 text-sm text-muted">L’ordre est celui des bénéficiaires. Un nom barré a déjà reçu la cagnotte.</p>

      <div className="mt-6">
        <Button className="w-full" onClick={() => void share()}>
          Partager le lien
        </Button>
        <label htmlFor="invite" className="kicker mt-4 block">
          Lien d’invitation
        </label>
        <input id="invite" readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="mt-2 min-h-11 w-full border border-line bg-transparent px-3 text-base"/>
        <Button variant="quiet" className="mt-1 px-0" onClick={() => void copy()}>
          Copier le lien
        </Button>
        {feedback ? (<p role="status" className="text-sm">
            {feedback}
          </p>) : null}
      </div>

      {model.members.length === 0 ? (<p className="mt-8 text-muted">Aucun membre pour l’instant.</p>) : (<ol className="mt-6">
          {placed.map((member, index) => {
                const struck = served.has(index);
                return (<li key={member.id} className="ledger-line flex min-h-14 items-center gap-3 py-3">
                <span className="num w-8 text-2xl leading-none">{String(index + 1).padStart(2, '0')}</span>
                <span className={cn('truncate', struck && 'text-muted line-through decoration-2')}>{member.name}</span>
              </li>);
            })}
        </ol>)}

      {waiting.length > 0 ? (<div className="mt-8">
          <h3 className="kicker">Pas encore dans l’ordre</h3>
          <ul className="mt-2">
            {waiting.map((member) => (<li key={member.id} className="ledger-line py-3">
                {member.name}
              </li>))}
          </ul>
        </div>) : null}

      <Button variant="quiet" className="mt-6 px-0" onClick={model.reopenJoin}>
          {model.selfMemberId ? 'Changer de nom sur cet appareil' : 'Choisir mon nom'}
      </Button>
    </section>);
}
