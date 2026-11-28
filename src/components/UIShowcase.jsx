import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Field, SelectInput, TextInput } from './ui';
import { Switch } from './Switch';

const buttonVariants = [
  { variant: 'primary', label: 'Principal' },
  { variant: 'secondary', label: 'Secondaire' },
  { variant: 'ghost', label: 'Fantôme' },
  { variant: 'danger', label: 'Danger' },
];

export function UIShowcase() {
  const [toggle, setToggle] = useState(false);
  const [demoDay, setDemoDay] = useState(3);

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-paper px-4 py-6 text-ink">
      <header>
        <div>
          <p className="kicker">Cauris · développement</p>
          <h1 className="num mt-1 text-4xl leading-none">Kit d’interface</h1>
        </div>
      </header>
      <p className="mt-3 text-sm text-muted">Composants et états interactifs. Le thème suit les préférences de l’appareil.</p>
      <p className="mt-2"><Link className="font-semibold underline" to="/">Retour à l’accueil</Link></p>

      <section className="mt-8 rounded-2xl border border-line p-4" aria-labelledby="buttons-heading">
        <h2 id="buttons-heading" className="kicker">Boutons</h2>
        <div className="mt-3 space-y-5">
          {buttonVariants.map(({ variant, label }) => (
            <div key={variant}>
              <h3 className="mb-2 text-sm font-semibold">{label}</h3>
              <div className="grid grid-cols-2 gap-2">
                <Button variant={variant}>Normal</Button>
                <Button variant={variant} className="brightness-110">Survol</Button>
                <Button variant={variant} className="translate-y-px brightness-90">Pressé</Button>
                <Button variant={variant} className="ring-2 ring-ink ring-offset-2 ring-offset-paper">Focus</Button>
                <Button variant={variant} disabled>Désactivé</Button>
                <Button variant={variant} loading>Chargement</Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="switches-heading">
        <h2 id="switches-heading" className="kicker">Interrupteurs</h2>
        <div className="mt-2 space-y-2">
          <Switch
            checked={toggle}
            label="Interrupteur interactif"
            description="Clique sur toute la ligne ou utilise Espace."
            onChange={(value) => setToggle(value)}
          />
          <Switch checked={true} label="Activé" onChange={() => {}} />
          <Switch checked={false} label="Désactivé" onChange={() => {}} />
          <Switch checked={false} label="Désactivé · indisponible" disabled disabledReason="Exemple d’une raison affichée." onChange={() => {}} />
          <Switch checked={true} label="Enregistrement en cours" loading onChange={() => {}} />
          <Switch
            checked={false}
            label="Erreur avec nouvelle tentative"
            onChange={async () => {
              throw new Error('Échec simulé : vérifie la connexion puis réessaie.');
            }}
          />
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="days-heading">
        <h2 id="days-heading" className="kicker">Pastilles de jours</h2>
        <div className="mt-3 flex justify-between gap-1" role="group" aria-label="Choisir le jour">
          {[
            ['L', 'Lundi', 1], ['M', 'Mardi', 2], ['M', 'Mercredi', 3],
            ['J', 'Jeudi', 4], ['V', 'Vendredi', 5], ['S', 'Samedi', 6], ['D', 'Dimanche', 7],
          ].map(([short, full, day]) => (
            <Button
              key={day}
              variant={demoDay === day ? 'primary' : 'secondary'}
              className="h-12 min-w-0 flex-1 rounded-full p-0"
              aria-label={full}
              aria-pressed={demoDay === day}
              onClick={() => setDemoDay(day)}
            >
              {demoDay === day ? <><span>{short}</span><span aria-hidden="true" className="text-xs">✓</span></> : short}
            </Button>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="kicker">Champs</h2>
        <Field id="ui-text" label="Texte">
          <TextInput id="ui-text" defaultValue="Valeur saisie"/>
        </Field>
        <Field id="ui-focus" label="Focus" hint="Contour visible au clavier.">
          <TextInput id="ui-focus" defaultValue="Champ focalisé" className="ring-2 ring-ink ring-offset-2 ring-offset-paper"/>
        </Field>
        <Field id="ui-select" label="Sélection">
          <SelectInput id="ui-select" defaultValue="mercredi">
            <option value="mercredi">Mercredi</option>
            <option value="vendredi">Vendredi</option>
          </SelectInput>
        </Field>
        <Field id="ui-disabled" label="Désactivé" hint="Champ indisponible.">
          <TextInput id="ui-disabled" disabled defaultValue="Non modifiable"/>
        </Field>
        <Field id="ui-error" label="Erreur" hint="Le nom doit contenir au moins deux caractères.">
          <TextInput id="ui-error" aria-invalid="true" className="border-danger" defaultValue="A"/>
        </Field>
      </section>

      <section className="mt-5 rounded-2xl border border-line p-4" aria-labelledby="badges-heading">
        <h2 id="badges-heading" className="kicker">Badges</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge>En attente</Badge>
          <Badge variant="success">Payé</Badge>
          <Badge variant="warning">Rappel</Badge>
          <Badge variant="danger">Échec</Badge>
        </div>
      </section>
    </main>
  );
}
