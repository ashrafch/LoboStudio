export const revealEnd = 0.82;
// Native scroll fractions. An adjacent chapter begins as the previous ink
// reaches zero. The opening and closing plates persist at their outer edge.
export const editorialPlates = [
  {
    title: "Lobo Studio",
    description: "",
    enter: 0,
    full: 0,
    release: 0.137,
    end: 0.16,
  },
  {
    title: "La struttura",
    description:
      "Dal piano terra, i solai scandiscono la crescita dell’edificio.",
    enter: 0.16,
    full: 0.188,
    release: 0.342,
    end: 0.365,
  },
  {
    title: "Le logge",
    description: "Rientranze e vetrate danno profondità alla facciata.",
    enter: 0.365,
    full: 0.393,
    release: 0.555,
    end: 0.58,
  },
  {
    title: "Il prospetto",
    description: "Gli ultimi livelli disegnano il profilo della copertura.",
    enter: 0.58,
    full: 0.608,
    release: 0.794,
    end: revealEnd,
  },
  {
    title: "Rainaldi",
    description: "Il volume completo, dal basamento al fotovoltaico.",
    enter: revealEnd,
    full: 0.848,
    release: 1,
    end: 1,
  },
] as const;
export const editorialCuts = editorialPlates.map((plate) => plate.enter);
export const phases = [
  {
    at: 0.12,
    title: "Il basamento",
    text: "Il lotto e il piano terra danno forma all’impianto dell’edificio.",
  },
  {
    at: 0.3,
    title: "I primi livelli",
    text: "I solai e i primi serramenti scandiscono la crescita del volume.",
  },
  {
    at: 0.49,
    title: "Facciate e logge",
    text: "Balconi e logge danno profondità al prospetto. Le vetrate ne scandiscono il ritmo.",
  },
  {
    at: 0.68,
    title: "La copertura",
    text: "I pannelli fotovoltaici completano il profilo superiore.",
  },
  {
    at: revealEnd,
    title: "Rainaldi",
    text: "Dal basamento alla copertura, il volume si legge ora per intero.",
  },
] as const;
