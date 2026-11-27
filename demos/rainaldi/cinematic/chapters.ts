export const chapters = [
  {
    at: 0,
    nav: "Insieme",
    title: "Rainaldi",
    text: "Una lettura dei volumi, dalle logge alla copertura.",
  },
  {
    at: 0.15,
    nav: "Prospetti",
    title: "Due prospetti",
    text: "L’angolo mette in relazione il fronte lungo e il fianco dell’edificio.",
  },
  {
    at: 0.35,
    nav: "Facciata",
    title: "Le logge",
    text: "Il ritmo delle aperture si alterna ai parapetti pieni e alle vetrate.",
  },
  {
    at: 0.6,
    nav: "Angolo",
    title: "Lo spigolo",
    text: "I bordi dei balconi disegnano linee orizzontali tra i due prospetti.",
  },
  {
    at: 0.85,
    nav: "Copertura",
    title: "La copertura",
    text: "I pannelli fotovoltaici emergono sopra il profilo dell’ultimo piano.",
  },
] as const;
type Point = [number, number, number];
export type Key = {
  at: number;
  eye: Point;
  target: Point;
  fov: number;
  chapter: number;
  roll?: number;
  ease?: "smooth" | "linear";
};
export const keys: Key[] = [
  { at: 0, eye: [37, 23, 37], target: [-1, 7, 0], fov: 32, chapter: 0 },
  { at: 0.15, eye: [33, 19, 31], target: [0, 7, 0], fov: 33, chapter: 1 },
  { at: 0.35, eye: [33, 10, 8], target: [1, 7, 0], fov: 35, chapter: 2 },
  { at: 0.5, eye: [21, 10, 8], target: [3, 8, 3], fov: 33, chapter: 2 },
  { at: 0.6, eye: [17, 12, 13], target: [3, 10, 6], fov: 33, chapter: 3 },
  { at: 0.75, eye: [12, 13, 22], target: [2, 10, 6], fov: 34, chapter: 3 },
  { at: 0.85, eye: [6, 15, 32], target: [0, 9, 2], fov: 34, chapter: 4 },
  { at: 1, eye: [12, 29, 42], target: [-1, 8, 0], fov: 34, chapter: 4 },
];
export function chapterAt(progress: number) {
  let index = 0;
  for (const key of keys) {
    if (key.at > progress) break;
    index = key.chapter;
  }
  return index;
}
