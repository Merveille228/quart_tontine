import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { weekdayLabel } from '../lib/weeks';
import { formatDeadlineLabel, formatRange } from '../lib/format';
import { placedMembers, validateSettings, waitingMembers } from '../lib/members';
import { getDeadline, getWeekWindow } from '../lib/weeks';
import { useAuth } from '../auth';
import { useTontine } from '../tontine/context';
import { IconDown, IconUp } from './Icons';
import { Button, Field, SelectInput, Switch, TextInput } from './ui';
const DAYS = [1, 2, 3, 4, 5, 6, 7];
function fromTontine(tontine) {
    return {
        name: tontine.name,
        amount: tontine.amount,
        currency: tontine.currency,
        start_date: tontine.start_date,
        week_end_day: tontine.week_end_day,
        deadline_day_offset: tontine.deadline_day_offset,
        deadline_time: tontine.deadline_time.slice(0, 5),
    };
}
export function AdminScreen() {
    const model = useTontine();
    const { signOut } = useAuth();
    const tontine = model.tontine;
    const [form, setForm] = useState(tontine ? fromTontine(tontine) : null);
    const [amount, setAmount] = useState(tontine ? String(tontine.amount) : '');
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [name, setName] = useState('');
    const [adding, setAdding] = useState(false);
    const [removeId, setRemoveId] = useState(null);
    const [resetArmed, setResetArmed] = useState(false);
    const [formError, setFormError] = useState(null);
    const [reminderForm, setReminderForm] = useState(() => reminderSettingsFrom(tontine));
    const [reminderDirty, setReminderDirty] = useState(false);
    const [reminderBusy, setReminderBusy] = useState(false);
    const signature = tontine ? JSON.stringify(fromTontine(tontine)) : '';
    useEffect(() => {
        if (!tontine || dirty)
            return;
        const next = fromTontine(tontine);
        setForm(next);
        setAmount(String(next.amount));
    }, [dirty, signature, tontine]);
    const reminderSignature = tontine
        ? JSON.stringify([tontine.push_enabled, tontine.reminder_days, tontine.reminder_hour])
        : '';
    useEffect(() => {
        if (!tontine || reminderDirty) return;
        setReminderForm(reminderSettingsFrom(tontine));
    }, [reminderDirty, reminderSignature, tontine]);
    const preview = useMemo(() => {
        if (!form)
            return null;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(form.start_date))
            return null;
        if (form.week_end_day < 1 || form.week_end_day > 7)
            return null;
        if (!/^\d{2}:\d{2}$/.test(form.deadline_time))
            return null;
        const config = {
            startDate: form.start_date,
            weekEndDay: form.week_end_day,
            deadlineDayOffset: form.deadline_day_offset,
            deadlineTime: form.deadline_time,
            weekCount: 1,
        };
        const week = getWeekWindow(config, 0);
        return `${formatRange(week.start, week.end)}, remise ${formatDeadlineLabel(getDeadline(config, 0))}.`;
    }, [form]);
    if (!tontine || !form)
        return null;
    if (!model.isAdmin)
        return <Navigate to={`${model.path}/semaine`} replace/>;
    const placed = placedMembers(model.members);
    const waiting = waitingMembers(model.members);
    function edit(key, value) {
        setDirty(true);
        setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    }
    async function save(event) {
        event.preventDefault();
        if (!form)
            return;
        const parsed = validateSettings({ ...form, amount: Number(amount) });
        if (typeof parsed === 'string') {
            setFormError(parsed);
            return;
        }
        setFormError(null);
        setSaving(true);
        const ok = await model.saveSettings(parsed);
        if (ok)
            setDirty(false);
        setSaving(false);
    }
    function editReminder(key, value) {
        setReminderDirty(true);
        setReminderForm((prev) => ({ ...prev, [key]: value }));
    }
    function toggleReminderDay(day, checked) {
        const days = new Set(reminderForm.reminder_days);
        if (checked) days.add(day);
        else days.delete(day);
        editReminder('reminder_days', [...days].sort((a, b) => a - b));
    }
    async function saveReminders() {
        setReminderBusy(true);
        const saved = await model.saveReminderSettings(reminderForm);
        if (saved) setReminderDirty(false);
        setReminderBusy(false);
    }
    async function sendReminderNow() {
        setReminderBusy(true);
        await model.sendReminderNow();
        setReminderBusy(false);
    }
    async function sendTestNotification() {
        setReminderBusy(true);
        await model.sendTestNotification();
        setReminderBusy(false);
    }
    return (<section>
      <h2 className="num text-4xl leading-none">Admin</h2>
      <p className="mt-3 text-sm text-muted">Les cotisations et la remise se cochent dans l’onglet Semaine.</p>

      <form className="mt-6" onSubmit={(event) => void save(event)}>
        <h3 className="kicker">Réglages</h3>
        <Field id="tontine-name" label="Nom">
          <TextInput id="tontine-name" value={form.name} maxLength={80} onChange={(event) => edit('name', event.target.value)}/>
        </Field>
        <Field id="amount" label="Montant par personne et par semaine">
          <TextInput id="amount" inputMode="numeric" value={amount} onChange={(event) => {
            setDirty(true);
            setAmount(event.target.value.replace(/\D/g, ''));
        }}/>
        </Field>
        <Field id="currency" label="Devise">
          <TextInput id="currency" list="currencies" maxLength={8} value={form.currency} onChange={(event) => edit('currency', event.target.value)}/>
          <datalist id="currencies">
            <option value="FCFA"/>
            <option value="XOF"/>
            <option value="EUR"/>
            <option value="GNF"/>
            <option value="USD"/>
          </datalist>
        </Field>
        <Field id="start" label="Date de début" hint="Changer cette date décale toutes les semaines.">
          <TextInput id="start" type="date" value={form.start_date} onChange={(event) => edit('start_date', event.target.value)}/>
        </Field>
        <Field id="end-day" label="Fin de la semaine">
          <SelectInput id="end-day" value={form.week_end_day} onChange={(event) => edit('week_end_day', Number(event.target.value))}>
            {DAYS.map((day) => (<option key={day} value={day}>
                {weekdayLabel(day)}
              </option>))}
          </SelectInput>
        </Field>
        <Field id="offset" label="Remise">
          <SelectInput id="offset" value={form.deadline_day_offset} onChange={(event) => edit('deadline_day_offset', Number(event.target.value))}>
            <option value={0}>Le jour même</option>
            <option value={1}>Le lendemain</option>
            <option value={2}>Deux jours après</option>
            <option value={3}>Trois jours après</option>
            <option value={4}>Quatre jours après</option>
            <option value={5}>Cinq jours après</option>
            <option value={6}>Six jours après</option>
          </SelectInput>
        </Field>
        <Field id="time" label="Heure limite">
          <TextInput id="time" type="time" value={form.deadline_time} onChange={(event) => edit('deadline_time', event.target.value)}/>
        </Field>
        {preview ? <p className="mt-4 text-sm text-muted">Première semaine : {preview}</p> : null}
        {formError ? (<p role="alert" className="mt-3 text-sm text-danger">
            {formError}
          </p>) : null}
        <Button type="submit" className="mt-5 w-full" disabled={saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </form>

      {!model.example ? (
        <section className="mt-10 border-t border-line pt-6">
          <h3 className="kicker">Notifications</h3>
          <p className="mt-2 text-sm text-muted">Les rappels ciblent les membres sans cotisation enregistrée, sur les appareils abonnés. Fuseau : Africa/Lome.</p>
          <Switch
            checked={reminderForm.push_enabled}
            label={reminderForm.push_enabled ? 'Notifications activées' : 'Notifications désactivées'}
            onChange={(enabled) => editReminder('push_enabled', enabled)}
          />
          <fieldset className="mt-3">
            <legend className="kicker">Jours des rappels</legend>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={reminderForm.reminder_days.includes(3)} onChange={(event) => toggleReminderDay(3, event.target.checked)} />
              Mercredi
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" checked={reminderForm.reminder_days.includes(5)} onChange={(event) => toggleReminderDay(5, event.target.checked)} />
              Vendredi
            </label>
          </fieldset>
          <Field id="reminder-hour" label="Heure des rappels (Africa/Lome)">
            <SelectInput
              id="reminder-hour"
              value={reminderForm.reminder_hour}
              onChange={(event) => editReminder('reminder_hour', Number(event.target.value))}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>{String(hour).padStart(2, '0')} h</option>
              ))}
            </SelectInput>
          </Field>
          <Button className="mt-4 w-full" disabled={!reminderDirty || reminderBusy} onClick={() => void saveReminders()}>
            {reminderBusy ? 'Enregistrement…' : 'Enregistrer les notifications'}
          </Button>
          <Button variant="quiet" className="mt-2 w-full" disabled={!tontine.push_enabled || !reminderForm.push_enabled || reminderDirty || reminderBusy} onClick={() => void sendReminderNow()}>
            Envoyer un rappel maintenant
          </Button>
          <Button variant="quiet" className="mt-1 w-full" disabled={reminderBusy} onClick={() => void sendTestNotification()}>
            Notification de test
          </Button>
          {!model.selfMemberId ? (
            <p className="mt-2 text-sm text-muted">Pour recevoir le test sur ce téléphone, choisis ton nom dans l’onglet Membres et active les rappels.</p>
          ) : null}
        </section>
      ) : null}

      <div className="mt-10">
        <h3 className="kicker">Inscriptions</h3>
        <Switch checked={tontine.join_open} label={tontine.join_open ? 'Ouvertes, via le lien' : 'Fermées'} onChange={(open) => void model.setJoinOpen(open)}/>
      </div>

      <div className="mt-10">
        <h3 className="kicker">Membres</h3>
        <form className="mt-3 flex gap-2" onSubmit={(event) => {
            event.preventDefault();
            setAdding(true);
            void model.addMember(name).finally(() => {
                setAdding(false);
                setName('');
            });
        }}>
          <label className="sr-only" htmlFor="new-member">
            Nom du membre
          </label>
          <TextInput id="new-member" value={name} maxLength={40} placeholder="Nom" onChange={(event) => setName(event.target.value)}/>
          <Button type="submit" disabled={adding || name.trim().length === 0}>
            Ajouter
          </Button>
        </form>

        <ul className="mt-4">
          {placed.map((member, index) => (<li key={member.id} className="ledger-line py-2">
              <div className="flex items-center gap-2">
                <span className="num w-8 text-xl">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 truncate">{member.name}</span>
                <button type="button" className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label={`Monter ${member.name}`} disabled={index === 0} onClick={() => void model.moveMember(member.id, -1)}>
                  <IconUp />
                </button>
                <button type="button" className="grid h-11 w-11 place-items-center disabled:opacity-30" aria-label={`Descendre ${member.name}`} disabled={index === placed.length - 1} onClick={() => void model.moveMember(member.id, 1)}>
                  <IconDown />
                </button>
              </div>
              {removeId === member.id ? (<div className="flex gap-2 pl-10">
                  <Button variant="danger" className="px-0" onClick={() => void model.removeMember(member.id).then(() => setRemoveId(null))}>
                    Confirmer le retrait
                  </Button>
                  <Button variant="quiet" onClick={() => setRemoveId(null)}>
                    Annuler
                  </Button>
                </div>) : (<button type="button" className="min-h-11 pl-10 text-sm text-danger" onClick={() => setRemoveId(member.id)}>
                  Retirer
                </button>)}
            </li>))}
        </ul>

        {waiting.length > 0 ? (<div className="mt-6">
            <h3 className="kicker">À placer</h3>
            <ul>
              {waiting.map((member) => (<li key={member.id} className="ledger-line py-3">
                  <p>{member.name}</p>
                  <div className="mt-1 flex gap-2">
                    <Button variant="quiet" className="px-0" onClick={() => void model.placeMember(member.id)}>
                      Placer à la fin
                    </Button>
                    <Button variant="danger" onClick={() => void model.removeMember(member.id)}>
                      Retirer
                    </Button>
                  </div>
                </li>))}
            </ul>
          </div>) : null}
      </div>

      <div className="mt-12 mb-4">
        <h3 className="kicker">Remise à zéro</h3>
        <p className="mt-2 text-sm text-muted">Efface les cotisations et les remises. L’ordre des membres reste en place.</p>
        {resetArmed ? (<div className="mt-3 flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => {
                void model.resetCycle().then(() => setResetArmed(false));
            }}>
              Confirmer l’effacement
            </Button>
            <Button variant="quiet" onClick={() => setResetArmed(false)}>
              Annuler
            </Button>
          </div>) : (<Button variant="danger" className="mt-3 px-0" onClick={() => setResetArmed(true)}>
            Remettre les cotisations à zéro
          </Button>)}
        {model.example ? null : (<Button variant="quiet" className="mt-6 px-0" onClick={() => void signOut()}>
            Se déconnecter
          </Button>)}
      </div>
    </section>);
}

function reminderSettingsFrom(tontine) {
    return {
        push_enabled: Boolean(tontine?.push_enabled),
        reminder_days: Array.isArray(tontine?.reminder_days) ? tontine.reminder_days.map(Number) : [3, 5],
        reminder_hour: Number.isInteger(Number(tontine?.reminder_hour)) ? Number(tontine?.reminder_hour) : 9,
    };
}
