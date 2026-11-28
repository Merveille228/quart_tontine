import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Frame } from '../components/Shell';
import { Button, Field, SelectInput, TextInput } from '../components/ui';
import { errorMessage } from '../lib/errors';
import { formatDeadlineLabel, formatRange } from '../lib/format';
import { createSlug } from '../lib/slug';
import { supabase } from '../lib/supabase';
import { getDeadline, getWeekWindow, toIsoDate, weekdayLabel } from '../lib/weeks';
const DAYS = [1, 2, 3, 4, 5, 6, 7];
export function NewTontinePage() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [amount, setAmount] = useState('2500');
    const [currency, setCurrency] = useState('FCFA');
    const [start, setStart] = useState(() => toIsoDate(new Date()));
    const [weekEnd, setWeekEnd] = useState(5);
    const [offset, setOffset] = useState(1);
    const [time, setTime] = useState('12:00');
    const [error, setError] = useState(null);
    const [pending, setPending] = useState(false);
    const preview = useMemo(() => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(time))
            return null;
        const config = {
            startDate: start,
            weekEndDay: weekEnd,
            deadlineDayOffset: offset,
            deadlineTime: time,
            weekCount: 1,
        };
        const week = getWeekWindow(config, 0);
        return `Première semaine : ${formatRange(week.start, week.end)}, remise ${formatDeadlineLabel(getDeadline(config, 0))}.`;
    }, [offset, start, time, weekEnd]);
    async function submit(event) {
        event.preventDefault();
        if (!supabase || !user)
            return;
        const trimmed = name.trim();
        const value = Number(amount);
        if (trimmed.length < 1 || trimmed.length > 80) {
            setError('Le nom doit faire entre 1 et 80 caractères.');
            return;
        }
        if (!Number.isInteger(value) || value < 1) {
            setError('Le montant doit être un entier supérieur à zéro.');
            return;
        }
        if (currency.trim().length < 1 || currency.trim().length > 8) {
            setError('La devise doit faire entre 1 et 8 caractères.');
            return;
        }
        setPending(true);
        setError(null);
        let slug = createSlug();
        let failure = null;
        for (let attempt = 0; attempt < 2; attempt++) {
            if (attempt === 1)
                slug = createSlug();
            const { error: insertError } = await supabase.from('tontines').insert({
                slug,
                admin_id: user.id,
                name: trimmed,
                amount: value,
                currency: currency.trim(),
                start_date: start,
                week_end_day: weekEnd,
                deadline_day_offset: offset,
                deadline_time: time,
                join_open: true,
            });
            if (!insertError) {
                navigate(`/t/${slug}/admin`, { replace: true });
                return;
            }
            failure = insertError.message;
            if (!/duplicate|unique/i.test(insertError.message))
                break;
        }
        setPending(false);
        setError(errorMessage({ message: failure ?? '' }));
    }
    return (<Frame>
      <h1 className="num text-[2.4rem] leading-none">Nouvelle tontine</h1>
      <form className="mt-6" onSubmit={(event) => void submit(event)}>
        <Field id="name" label="Nom">
          <TextInput id="name" value={name} maxLength={80} placeholder="Vendredi des amis" onChange={(event) => setName(event.target.value)} required/>
        </Field>
        <Field id="amount" label="Montant par personne et par semaine">
          <TextInput id="amount" inputMode="numeric" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ''))} required/>
        </Field>
        <Field id="currency" label="Devise">
          <TextInput id="currency" list="currencies" maxLength={8} value={currency} onChange={(event) => setCurrency(event.target.value)} required/>
          <datalist id="currencies">
            <option value="FCFA"/>
            <option value="XOF"/>
            <option value="EUR"/>
            <option value="GNF"/>
          </datalist>
        </Field>
        <Field id="start" label="Date de début">
          <TextInput id="start" type="date" value={start} onChange={(event) => setStart(event.target.value)} required/>
        </Field>
        <Field id="end-day" label="Fin de la semaine">
          <SelectInput id="end-day" value={weekEnd} onChange={(event) => setWeekEnd(Number(event.target.value))}>
            {DAYS.map((day) => (<option key={day} value={day}>
                {weekdayLabel(day)}
              </option>))}
          </SelectInput>
        </Field>
        <Field id="offset" label="Remise">
          <SelectInput id="offset" value={offset} onChange={(event) => setOffset(Number(event.target.value))}>
            <option value={0}>Le jour même</option>
            <option value={1}>Le lendemain</option>
            <option value={2}>Deux jours après</option>
            <option value={3}>Trois jours après</option>
          </SelectInput>
        </Field>
        <Field id="time" label="Heure limite">
          <TextInput id="time" type="time" value={time} onChange={(event) => setTime(event.target.value)} required/>
        </Field>
        {preview ? <p className="mt-4 text-sm text-muted">{preview}</p> : null}
        {error ? (<p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>) : null}
        <Button type="submit" className="mt-5 w-full" disabled={pending}>
          {pending ? 'Création…' : 'Créer la tontine'}
        </Button>
      </form>
    </Frame>);
}
