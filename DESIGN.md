# Cauris — direction visuelle

Cauris est le cahier de la tontine : un objet de poche pour des gens qui se font confiance et qui comptent de l’argent réel. L’interface doit ressembler à un carnet de caisse imprimé dans une petite imprimerie, pas à une fintech.

Le nom vient des cauris, coquillages longtemps utilisés comme monnaie en Afrique de l’Ouest. Il reste court, prononçable, et tient dans une icône.

## Principes

1. **Le chiffre est le sujet.** Montant de la cagnotte, numéro de semaine et compte à rebours sont les plus grands éléments de l’écran. Le reste est une légende.
2. **Une page, pas une pile de cartes.** Les listes sont des lignes de registre, séparées par un filet. Pas d’ombre portée, pas de verre dépoli, pas de carte répétée.
3. **Une seule couleur d’action.** Le vermillon marque ce qui demande l’œil : onglet actif, cotisation, bouton principal. Le vert n’apparaît que lorsque la semaine est complète.
4. **Le geste est discret.** Une coche se pose, le fond passe au vert, un nom se barre. Rien ne rebondit, rien ne boucle. `prefers-reduced-motion` coupe ces transitions.
5. **Le pouce d’abord.** Colonne unique, 16 px de marge à 360 px, cibles tactiles d’au moins 44 px, barre basse fixe avec `env(safe-area-inset-bottom)`. Les champs font 16 px pour éviter le zoom iOS.
6. **Le texte fait le travail de la couleur.** « Payé », « En attente », « Remise faite » sont écrits. La couleur ne porte jamais l’information seule.

## Palette

Six rôles, pas une gamme Tailwind.

| Rôle | Clair | Sombre | Usage |
| --- | --- | --- | --- |
| Papier | `#F3EEE6` | `#141210` | Fond de l’application |
| Bureau | `#E4DCCF` | `#0C0B0A` | Marge autour de la colonne, au-dessus de 520 px |
| Encre | `#1B1714` | `#F3EEE6` | Texte, filets forts, bouton principal en mode clair |
| Secondaire | `#5C534A` | `#C4BBB0` | Légendes, semaines à venir |
| Filet | `#DDD4C6` | `#2E2925` | Séparateurs de registre |
| Vermillon | `#B8431F` | `#E3925C` | Action, onglet actif, semaine en cours |
| Encre du sceau | `#FFF8F3` | `#1B1714` | Texte posé sur le vermillon |
| Vert de caisse | `#1F6A45` | `#8FCBAB` | Semaine complète, uniquement |
| Papier vert | `#E3F0E7` | `#1A2C23` | Fond quand toutes les cotisations sont là |

Le vermillon clair `#B8431F` est réservé au texte et aux aplats avec encre claire. Le vert n’est pas un succès générique : il signifie « la cagnotte est réunie ».

## Typographie

Chargée en local via Fontsource (latin et latin-ext), pour rester lisible hors ligne.

- **Public Sans** (400, 600) pour l’interface, les noms courants et les boutons. Humaniste, ouverte, bonne en petit corps sur un téléphone d’entrée de gamme. Ce n’est pas Inter.
- **Fraunces** (600, 700) pour les chiffres, le nom du bénéficiaire et le numéro de semaine. Empattements doux, chiffres alignés (`lining-nums` + `tabular-nums`).

Hiérarchie à 360 px :

- Bénéficiaire : Fraunces 600, 2.5 rem, interligne serré.
- Montant : Fraunces 600, 1.75 rem.
- Titres de section : Public Sans 600, 0.72 rem, capitales, approche large.
- Corps : Public Sans 400, 1 rem.

## Ton

Phrases courtes, tutoiement absent, vouvoiement absent : on parle comme dans le groupe, à l’infinitif ou avec le nom des choses. « Marquer la remise », « Partager le lien », « Délai dépassé ». Pas d’emoji, pas de point d’exclamation, pas de mascotte.

## Navigation

Barre fixe en bas, fond papier, filet supérieur. Trois onglets, plus « Admin » pour l’organisateur. Icône au trait 1.75 px et libellé toujours visible. L’onglet actif est en encre, avec un trait vermillon de 2 px au-dessus. Les autres sont en secondaire. Hauteur 64 px, plus la safe area.

## Icône

Un cahier crème sur fond vermillon, trois lignes de registre et un petit carré d’encre en guise de tampon. Versions 192 et 512, plus les variantes maskable (fond plein, motif dans la zone sûre centrale).
