// Initial placements for the existing GMG Seta photography. Context Use owns subsequent edits.
export const editorial = {
  studio: [
    {
      photo: 'atelier-disegno',
      role: 'studio',
      order: 10,
      title: {
        it: 'Il tavolo da lavoro',
        en: 'At the design table',
      },
      text: {
        it: 'Stendiamo la stampa sul tavolo per vedere dove cade il disegno quando la seta si piega.',
        en: 'We spread the print across the table to see how the pattern falls when the silk folds.',
      },
    },
    {
      photo: 'atelier-archivio',
      role: 'studio',
      order: 20,
      title: {
        it: 'L’archivio delle stampe',
        en: 'The print archive',
      },
      text: {
        it: 'Una riga, un fiore, una sfumatura. Tra i rotoli dell’archivio cerchiamo il punto di partenza per un nuovo disegno.',
        en: 'A stripe, a flower, a shade of blue. Among the rolls in the archive we look for the beginnings of a new design.',
      },
    },
  ],
  project: [
    {
      photo: 'flora-acquerello',
      role: 'project',
      order: 10,
      title: {
        it: 'L’acquerello',
        en: 'The watercolour',
      },
      text: {
        it: 'Per un matrimonio, un disegno di fiori ad acquerello nei toni del rosa, del lilla e dell’azzurro.',
        en: 'A wedding scarf begins with flowers painted in washes of pink, lilac and blue.',
      },
      groupId: 'wedding-flora',
    },
    {
      photo: 'flora-stampa',
      role: 'project',
      order: 20,
      title: {
        it: 'La stampa su seta',
        en: 'Printing on silk',
      },
      text: {
        it: 'Un bordo azzurro incornicia i petali e riprende il colore delle ombre.',
        en: 'A pale blue border picks up the shadows between the petals.',
      },
      groupId: 'wedding-flora',
    },
    {
      photo: 'flora-foulard',
      role: 'project',
      order: 30,
      title: {
        it: 'Il foulard',
        en: 'The finished scarf',
      },
      text: {
        it: 'Annodando il foulard, i verdi e i blu si mescolano tra le pieghe.',
        en: 'Once the scarf is tied, the greens and blues meet in the folds.',
      },
      groupId: 'wedding-flora',
    },
    {
      photo: 'flora-confezione',
      role: 'project',
      order: 40,
      title: {
        it: 'Il dono',
        en: 'The gift',
      },
      text: {
        it: 'Un nastro di seta e un biglietto coordinato completano il dono per gli ospiti.',
        en: 'A silk ribbon and matching stationery finish the gift for each guest.',
      },
      groupId: 'wedding-flora',
    },
  ],
  boutique: [
    {
      photo: 'intrecci-boutique',
      role: 'boutique',
      order: 10,
      title: {
        it: 'La seta alla luce del giorno.',
        en: 'Silk in daylight.',
      },
      text: {
        it: 'Provate i foulard INTRECCI nella nostra boutique in Via della Chiesa 38, a Cassina Rizzardi, vicino a Como.',
        en: 'Try on INTRECCI scarves at our boutique on Via della Chiesa 38 in Cassina Rizzardi, near Como.',
      },
    },
  ],
} as const;
