import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { weekdayLabel } from '../lib/weeks';
import { formatDeadlineLabel, formatRange } from '../lib/format';
import { placedMembers, validateSettings, waitingMembers } from '../lib/members';
import { getDeadline, getWeekWindow } from '../lib/weeks';
import { useAuth } from '../auth';
import { useTontine } from '../tontine/context';
import { errorMessage } from '../lib/errors';
import { createTontineCsv, downloadTontineCsv } from '../lib/tontine-export';
import { IconBell, IconDown, IconSend, IconUp } from './Icons';
import { Button, Field, SelectInput, TextInput } from './ui';
import { Switch } from './Switch';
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
    const navigate = useNavigate();
    const tontine = model.tontine;
    const [form, setForm] = useState(tontine ? fromTontine(tontine) : null);
    const [amount, setAmount] = useState(tontine ? String(tontine.amount) : '');
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [name, setName] = useState('');
    const [adding, setAdding] = useState(false);
    const [removeId, setRemoveId] = useState(null);
    const [removeWaitingId, setRemoveWaitingId] = useState(null);
    const [resetArmed, setResetArmed] = useState(false);
    const [formError, setFormError] = useState(null);
    const [reminderError, setReminderError] = useState(null);
    const [reminderForm, setReminderForm] = useState(() => reminderSettingsFrom(tontine));
    const [reminderDirty, setReminderDirty] = useState(false);
    const [reminderBusy, setReminderBusy] = useState(false);
    const [notificationAction, setNotificationAction] = useState(null);
    const [notificationsBusy, setNotificationsBusy] = useState(false);
    const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
    const [deleteName, setDeleteName] = useState('');
    const [deleteBusy, setDeleteBusy] = useState(false);
    const [deleteError, setDeleteError] = useState(null);
    const signature = tontine ? JSON.stringify(fromTontine(tontine)) : '';
    const settingsChanged = form
        ? JSON.stringify({ ...form, amount: Number(amount) }) !== signature
        : false;
    useEffect(() => {
        if (!tontine || dirty)
            return;
        const next = fromTontine(tontine);
        setForm(next);
        setAmount(String(next.amount));
    }, [dirty, signature, tontine]);
    const reminderSignature = reminderSettingsSignature(reminderSettingsFrom(tontine));
    const remindersChanged = reminderSettingsSignature(reminderForm) !== reminderSignature;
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
        if (!form) return;
        const next = { ...form, [key]: value };
        setForm(next);
        setDirty(JSON.stringify({ ...next, amount: Number(amount) }) !== signature);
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
        try {
            const ok = await model.saveSettings(parsed);
            if (ok) setDirty(false);
        } catch (cause) {
            setFormError(errorMessage(cause));
        } finally {
            setSaving(false);
        }
    }
    function editReminder(key, value) {
        const next = { ...reminderForm, [key]: value };
        setReminderDirty(reminderSettingsSignature(next) !== reminderSignature);
        setReminderForm(next);
    }
    function toggleReminderDay(day, checked) {
        const days = new Set(reminderForm.reminder_days);
        if (checked) days.add(day);
        else days.delete(day);
        editReminder('reminder_days', [...days].sort((a, b) => a - b));
    }
    async function setNotificationsEnabled(enabled) {
        setReminderForm((previous) => ({ ...previous, push_enabled: enabled }));
        setNotificationsBusy(true);
        try {
            const saved = await model.setPushEnabled(enabled);
            if (saved === false) throw new Error('Le réglage des notifications n’a pas été enregistré.');
            return true;
        } catch (cause) {
            setReminderForm((previous) => ({ ...previous, push_enabled: !enabled }));
            throw cause;
        } finally {
            setNotificationsBusy(false);
        }
    }
    async function saveReminders() {
        setReminderError(null);
        setReminderBusy(true);
        try {
            const saved = await model.saveReminderSettings(reminderForm);
            if (saved) setReminderDirty(false);
            else setReminderError(model.notice ?? 'Les réglages n’ont pas été enregistrés.');
        } catch (cause) {
            setReminderError(errorMessage(cause));
        } finally {
            setReminderBusy(false);
        }
    }
    async function sendReminderNow() {
        setNotificationAction('reminder');
        try {
            await model.sendReminderNow();
        } finally {
            setNotificationAction(null);
        }
    }
    async function sendTestNotification() {
        setNotificationAction('test');
        try {
            await model.sendTestNotification();
        } finally {
            setNotificationAction(null);
        }
    }
    function exportData() {
        downloadTontineCsv(createTontineCsv({
            tontine,
            members: model.members,
            payments: model.payments,
            payouts: model.payouts,
        }), tontine.slug);
    }
    async function deleteTontine() {
        if (deleteName !== tontine.name || !model.deleteTontine) return;
        setDeleteError(null);
        setDeleteBusy(true);
        try {
            const result = await model.deleteTontine();
            navigate('/', {
                replace: true,
                state: {
                    toast: 'Tontine supprimée',
                    warning: result?.pushWarning ?? null,
                },
            });
        } catch (cause) {
            setDeleteError(errorMessage(cause));
        } finally {
            setDeleteBusy(false);
        }
    }
    return (<section>
      <h2 className="num text-4xl leading-none">Admin</h2>
      <p className="mt-3 text-sm text-muted">Les cotisations et la remise se cochent dans l’onglet Semaine.</p>

      <form className="mt-6" onSubmit={(event) => void save(event)}>
        <h3 className="text-xl font-semibold">Réglages</h3>
        <Field id="tontine-name" label="Nom">
          <TextInput id="tontine-name" value={form.name} maxLength={80} onChange={(event) => edit('name', event.target.value)}/>
        </Field>
        <Field id="amount" label="Montant par personne et par semaine">
          <TextInput id="amount" inputMode="numeric" value={amount} onChange={(event) => {
            const next = event.target.value.replace(/\D/g, '');
            setDirty(JSON.stringify({ ...form, amount: Number(next) }) !== signature);
            setAmount(next);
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
        <Button type="submit" className="mt-5 w-full" loading={saving} disabled={!settingsChanged}>
          {saving ? 'Enregistrement…' : 'Enregistrer les réglages'}
        </Button>
        {!settingsChanged && !saving ? <p className="mt-2 text-center text-sm text-muted">Aucun changement</p> : null}
      </form>

        <section className="mt-10 border-t border-line pt-6">
          <h3 className="text-xl font-semibold">Rappels</h3>
          <p className="mt-2 text-sm text-muted">
            {model.example
              ? 'Exemple local : les réglages sont conservés sur cet appareil, aucune notification réelle n’est envoyée.'
              : 'Les rappels ciblent les membres sans cotisation enregistrée, sur les appareils abonnés. Fuseau : Africa/Lome.'}
          </p>
          <Switch
            checked={Boolean(tontine.push_enabled)}
            label="Notifications de la tontine"
            description="Active ou suspend les rappels pour tous les membres."
            disabled={reminderBusy || Boolean(notificationAction)}
            disabledReason={reminderBusy || notificationAction ? 'Attends la fin de l’autre action.' : undefined}
            loading={notificationsBusy}
            onChange={setNotificationsEnabled}
          />
          <fieldset className="mt-3">
            <legend className="kicker">Jours des rappels</legend>
            <div className="mt-2 grid grid-cols-7 gap-2" role="group" aria-label="Jours des rappels">
              {[
                { day: 1, short: 'L', full: 'Lundi' },
                { day: 2, short: 'M', full: 'Mardi' },
                { day: 3, short: 'M', full: 'Mercredi' },
                { day: 4, short: 'J', full: 'Jeudi' },
                { day: 5, short: 'V', full: 'Vendredi' },
                { day: 6, short: 'S', full: 'Samedi' },
                { day: 7, short: 'D', full: 'Dimanche' },
              ].map(({ day, short, full }) => {
                const selected = reminderForm.reminder_days.includes(day);
                return (
                  <Button
                    key={day}
                    variant={selected ? 'primary' : 'secondary'}
                    className="h-11 min-h-11 w-full min-w-0 rounded-full p-0"
                    aria-label={full}
                    aria-pressed={selected}
                    disabled={reminderBusy || notificationsBusy || Boolean(notificationAction)}
                    onClick={() => toggleReminderDay(day, !selected)}
                  >
                    {selected ? <><span>{short}</span><span aria-hidden="true" className="text-xs">✓</span></> : short}
                  </Button>
                );
              })}
            </div>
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
          {reminderError ? (
            <div className="mt-3 rounded-lg border border-danger px-3 py-2 text-sm text-danger" role="alert">
              <p>{reminderError}</p>
              <Button variant="ghost" className="mt-1 px-2 text-danger" disabled={reminderBusy} onClick={() => void saveReminders()}>
                Réessayer
              </Button>
            </div>
          ) : null}
          <Button className="mt-4 w-full" loading={reminderBusy} disabled={!remindersChanged || notificationsBusy || Boolean(notificationAction)} onClick={() => void saveReminders()}>
            {reminderBusy ? 'Enregistrement…' : 'Enregistrer les rappels'}
          </Button>
          {!remindersChanged && !reminderBusy ? <p className="mt-2 text-center text-sm text-muted">Aucun changement</p> : null}
          <Button variant="secondary" className="mt-4 w-full" icon={<IconBell className="h-5 w-5"/>} loading={notificationAction === 'reminder'} disabled={!tontine.push_enabled || remindersChanged || reminderBusy || notificationsBusy || Boolean(notificationAction)} onClick={() => void sendReminderNow()}>
            {notificationAction === 'reminder' ? 'Envoi du rappel…' : 'Envoyer un rappel maintenant'}
          </Button>
          <Button variant="secondary" className="mt-2 w-full" icon={<IconSend className="h-5 w-5"/>} loading={notificationAction === 'test'} disabled={reminderBusy || notificationsBusy || Boolean(notificationAction)} onClick={() => void sendTestNotification()}>
            {notificationAction === 'test' ? 'Envoi du test…' : 'Notification de test'}
          </Button>
          {!model.selfMemberId ? (
            <p className="mt-2 text-sm text-muted">Pour recevoir le test sur ce téléphone, choisis ton nom dans l’onglet Membres et active les rappels.</p>
          ) : null}
        </section>

      <div className="mt-10 border-t border-line pt-6">
        <h3 className="text-xl font-semibold">Inscriptions</h3>
        <Switch
          checked={tontine.join_open}
          label="Inscriptions ouvertes"
          description="Autoriser les nouveaux membres à s’ajouter depuis le lien."
          onChange={model.setJoinOpen}
        />
      </div>

      <div className="mt-10 border-t border-line pt-6">
        <h3 className="text-xl font-semibold">Membres</h3>
        <form className="mt-3 flex min-w-0 gap-2" onSubmit={(event) => {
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
          <TextInput id="new-member" className="min-w-0 flex-1" value={name} maxLength={40} placeholder="Nom" onChange={(event) => setName(event.target.value)}/>
          <Button type="submit" className="flex-none" loading={adding} disabled={name.trim().length === 0}>
            Ajouter
          </Button>
        </form>

        <ul className="mt-4">
          {placed.map((member, index) => (<li key={member.id} className="ledger-line py-2">
              <div className="flex items-center gap-2">
                <span className="num w-8 text-xl">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1 truncate">{member.name}</span>
                <Button variant="ghost" className="h-12 w-12 shrink-0 p-0" aria-label={`Monter ${member.name}`} disabled={index === 0} icon={<IconUp />} onClick={() => void model.moveMember(member.id, -1)}/>
                <Button variant="ghost" className="h-12 w-12 shrink-0 p-0" aria-label={`Descendre ${member.name}`} disabled={index === placed.length - 1} icon={<IconDown />} onClick={() => void model.moveMember(member.id, 1)}/>
              </div>
              {removeId === member.id ? (<div className="mt-2 flex gap-2 pl-10">
                  <Button variant="danger" onClick={() => void model.removeMember(member.id).then(() => setRemoveId(null))}>
                    Confirmer le retrait
                  </Button>
                  <Button variant="ghost" onClick={() => setRemoveId(null)}>
                    Annuler
                  </Button>
                </div>) : (<Button variant="danger" className="mt-2 ml-10" onClick={() => setRemoveId(member.id)}>
                  Retirer
                </Button>)}
            </li>))}
        </ul>

        {waiting.length > 0 ? (<div className="mt-6">
            <h3 className="kicker">À placer</h3>
            <ul>
              {waiting.map((member) => (<li key={member.id} className="ledger-line py-3">
                  <p>{member.name}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void model.placeMember(member.id)}>
                      Placer à la fin
                    </Button>
                    {removeWaitingId === member.id ? (
                      <>
                        <Button variant="danger" onClick={() => void model.removeMember(member.id).then(() => setRemoveWaitingId(null))}>
                          Confirmer le retrait
                        </Button>
                        <Button variant="ghost" onClick={() => setRemoveWaitingId(null)}>Annuler</Button>
                      </>
                    ) : (
                      <Button variant="danger" onClick={() => setRemoveWaitingId(member.id)}>
                        Retirer
                      </Button>
                    )}
                  </div>
                </li>))}
            </ul>
          </div>) : null}
      </div>

      <div className="mt-12 mb-8 border-t border-line pt-6">
        <h3 className="text-xl font-semibold">Remise à zéro</h3>
        <p className="mt-2 text-sm text-muted">Efface les cotisations et les remises. L’ordre des membres reste en place.</p>
        {resetArmed ? (<div className="mt-3 flex flex-wrap gap-2">
            <Button variant="danger" onClick={() => {
                void model.resetCycle().then(() => setResetArmed(false));
            }}>
              Confirmer l’effacement
            </Button>
            <Button variant="ghost" onClick={() => setResetArmed(false)}>
              Annuler
            </Button>
          </div>) : (<Button variant="danger" className="mt-3" onClick={() => setResetArmed(true)}>
            Remettre les cotisations à zéro
          </Button>)}
        {model.example ? null : (        <Button variant="ghost" className="mt-6" onClick={() => void signOut()}>
            Se déconnecter
          </Button>)}
      </div>

      <section className="mt-16 border-t border-line pt-8">
        <h3 className="text-xl font-semibold">Zone dangereuse</h3>
        <p className="mt-2 text-sm text-muted">Conservez une copie des données avant de supprimer la tontine.</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={exportData}>
          Exporter les données (CSV)
        </Button>
        <Button variant="danger" className="mt-4 w-full" onClick={() => {
            setDeleteName('');
            setDeleteError(null);
            setDeleteSheetOpen(true);
        }}>
          Supprimer cette tontine
        </Button>
      </section>

      {deleteSheetOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1b1714]/55" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleteBusy) setDeleteSheetOpen(false);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="delete-title" className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-2xl bg-paper px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <h2 id="delete-title" className="num text-3xl leading-tight">Supprimer cette tontine ?</h2>
            <p className="mt-3 text-sm text-muted">Cette action est définitive. Tous les membres, cotisations, remises et abonnements aux notifications seront supprimés. Le lien de la tontine ne fonctionnera plus.</p>
            <Field id="delete-confirmation" label={`Tapez le nom exact : ${tontine.name}`}>
              <TextInput id="delete-confirmation" autoComplete="off" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} />
            </Field>
            {deleteError ? (
              <div role="alert" className="mt-3 rounded-lg border border-danger px-3 py-2 text-sm text-danger">
                <p>{deleteError}</p>
                <Button variant="ghost" className="mt-2 px-2 text-danger" disabled={deleteBusy || model.example} onClick={() => void deleteTontine()}>
                  Réessayer
                </Button>
              </div>
            ) : null}
            <Button variant="danger" className="mt-5 w-full" loading={deleteBusy} disabled={deleteName !== tontine.name || deleteBusy || model.example} onClick={() => void deleteTontine()}>
              {deleteBusy ? 'Suppression…' : 'Supprimer définitivement'}
            </Button>
            {model.example ? <p className="mt-2 text-center text-sm text-muted">La suppression est disponible pour une tontine enregistrée.</p> : null}
            <Button variant="ghost" className="mt-2 w-full" disabled={deleteBusy} onClick={() => setDeleteSheetOpen(false)}>
              Annuler
            </Button>
          </section>
        </div>
      ) : null}
    </section>);
}

function reminderSettingsFrom(tontine) {
    return {
        push_enabled: Boolean(tontine?.push_enabled),
        reminder_days: Array.isArray(tontine?.reminder_days) ? tontine.reminder_days.map(Number) : [3, 5],
        reminder_hour: Number.isInteger(Number(tontine?.reminder_hour)) ? Number(tontine?.reminder_hour) : 9,
    };
}

function reminderSettingsSignature(settings) {
    return JSON.stringify({
        ...settings,
        reminder_days: [...settings.reminder_days].sort((a, b) => a - b),
    });
}
