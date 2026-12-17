// Football @9be956d. Keep the source IDs and punctuation for save and narrative continuity.

export const countries = [
  "France",
  "Algérie",
  "Maroc",
  "Mali",
  "Sénégal",
  "Côte d’Ivoire",
  "Cameroun",
  "Portugal",
  "Espagne",
  "Italie",
  "Belgique",
  "Angleterre",
  "Pays-Bas",
  "Allemagne",
  "Brésil",
  "Argentine",
  "Uruguay",
  "Japon"
]

export const positions = [
  {"id":"GB","label":"Gardien"},
  {"id":"DG","label":"Défenseur gauche"},
  {"id":"DC","label":"Défenseur central"},
  {"id":"DD","label":"Défenseur droit"},
  {"id":"MDC","label":"Milieu défensif"},
  {"id":"MC","label":"Milieu central"},
  {"id":"MOC","label":"Milieu offensif"},
  {"id":"AG","label":"Ailier gauche"},
  {"id":"BU","label":"Buteur"},
  {"id":"AD","label":"Ailier droit"}
]

export const memories = [
  {
    id: "memory-salon", visualKey: "salon", memoryLabel: "Souvenir 01",
    question: "Quand tu regardes un joueur, qu’est-ce que tu remarques en premier ?",
    answers: [
      {"id":"information","text":"Sa prise d’information."},
      {"id":"risk","text":"Sa prise de risque."},
      {"id":"first-touch","text":"Sa première touche."}
    ]
  },
  {
    id: "memory-cour", visualKey: "cour", memoryLabel: "Souvenir 02",
    question: "Quand t’as le ballon, qu’est-ce que tu regardes en premier ?",
    answers: [
      {"id":"opponent-distance","text":"La distance entre moi et l’adversaire."},
      {"id":"teammate-position","text":"Le placement de mon coéquipier."},
      {"id":"space","text":"L’espace pour créer quelque chose."}
    ]
  },
  {
    id: "memory-city", visualKey: "city", memoryLabel: "Souvenir 03",
    question: "Qu’est-ce qui te frustre le plus dans un match ?",
    answers: [
      {"id":"cannot-try","text":"Ne pas pouvoir tenter ce que j’ai en tête."},
      {"id":"too-slow","text":"Quand le jeu devient trop lent."},
      {"id":"too-individual","text":"Quand chacun joue personnel."}
    ]
  },
  {
    id: "memory-chambre", visualKey: "chambre", memoryLabel: "Souvenir 04",
    question: "Si ton coéquipier réussit là où toi tu voulais briller, tu ressens quoi en premier ?",
    answers: [
      {"id":"team-first","text":"Tant qu’on gagne, ça me va."},
      {"id":"happy-but-me","text":"Je suis content pour lui, mais j’aurais aimé que ce soit moi."},
      {"id":"prove-worth","text":"Ça me donne encore plus envie de montrer ce que je vaux."},
      {"id":"hidden-anger","text":"Ça m’énerve, même si je le montre pas."}
    ]
  },
  {
    id: "memory-porte", visualKey: "porte", memoryLabel: "Souvenir 05",
    question: "Quand tout le monde commence à douter de toi, qu’est-ce qui te pousse à continuer ?",
    answers: [
      {"id":"prove-wrong","text":"Leur prouver qu’ils se trompent."},
      {"id":"find-limit","text":"Voir jusqu’où je peux vraiment aller."},
      {"id":"too-much-given","text":"J’ai déjà trop donné pour m’arrêter maintenant."},
      {"id":"love-game","text":"Parce que jouer reste ce que j’aime le plus."}
    ]
  },
]

export type Line = { speaker: string, text: string }
const line = (speaker: string, text: string): Line => ({ speaker, text })

export const scenes = [
  {
    id: "apartment-before-city", location: "Appartement",
    lines: [
      line("Maman", "Je t’ai laissé à manger. Tu te serviras quand t’auras faim."),
      line("Héros", "Mmh."),
      line("Maman", "Et surtout, tu laisses pas tout traîner après."),
      line("Héros", "Oui."),
      line("Maman", "Tu comptes rester toute la soirée devant ça ?"),
      line("Héros", "Nan, après je vais au city avec Kemi et Rudhi."),
      line("Maman", "Encore… Faites attention. Et rentre pas trop tard, demain t’as cours."),
      line("Maman", "Et ferme bien quand tu pars."),
      line("Héros", "Maman—"),
      line("Maman", "Je suis en retard. On parle plus tard."),
      line("Maman", "À tout à l’heure."),
      line("Kemi", "Lâche la play un peu, viens on sort ?")
    ]
  },
  {
    id: "city-kemi-rudhi-before-3v3", location: "City",
    lines: [
      line("Kemi", "T’es bien long toi."),
      line("Héros", "Ferme-la."),
      line("Kemi", "Il veut jamais lâcher sa Play."),
      line("Rudhi", "Je suis même pas étonné."),
      line("Héros", "Vas-y toi."),
      line("Rudhi", "Tout ça pour perdre en plus."),
      line("Kemi", "On joue alors ?"),
      line("Héros", "Contre qui ?"),
      line("Kemi", "Eux. Ils parlent depuis tout à l’heure."),
      line("Rudhi", "C’est surtout toi qui parles depuis tout à l’heure."),
      line("Kemi", "T’es avec nous ou t’es avec eux ?"),
      line("Rudhi", "Je préfère même pas répondre.")
    ], next: "city-3v3"
  },
]

// The historical script stops at "city-3v3". New dialogue only below this line.
export function conclusion(ours: number, theirs: number, goals: number, passes: number, answers: string[] = []): Line[] {
  const opening = ours > theirs
    ? 'Ils parlent moins, là. T’as vu ?'
    : ours < theirs
      ? 'C’est bon, j’ai entendu le score. Pas besoin de le répéter.'
      : 'On va quand même pas rentrer sur un nul ?'

  const feedback = goals >= 2
    ? 'Toi, avec tes buts, tu vas plus nous lâcher demain.'
    : goals === 1
      ? 'Ton but, là… Je veux bien que tu me remontres ça demain.'
      : passes >= 3
        ? 'T’as vu comme ça va vite quand on se la donne ?'
        : passes > 0
          ? 'Demain, tu me la remets et tu pars. Je te la rends direct.'
          : 'La prochaine fois, lève la tête. Je suis là, moi aussi.'

  const reply = answers.includes('prove-wrong')
    ? (ours > theirs ? 'Demain, on leur remontre.' : 'Demain, c’est nous qui leur rappelons le score.')
    : answers.includes('find-limit')
      ? 'Demain, même heure. Je veux voir jusqu’où on peut aller.'
      : answers.includes('too-much-given')
        ? 'On a trop joué ici pour s’arrêter là. À demain.'
        : 'Demain, je lâche la Play avant que tu m’appelles.'

  return [line('Kemi', opening), line('Rudhi', feedback), line('Héros', reply)]
}
