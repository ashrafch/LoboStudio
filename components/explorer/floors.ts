/** Floors of the Rainaldi model, shared by the site and the 3D frame.
 *
 * Walls, doors and room outlines are measured on horizontal sections of the
 * studio's model (scripts/rainaldi/floors.py). Unit letters, room uses and
 * furniture are indicative until the studio confirms them. Plan coordinates
 * are metres in the model: x east, y north; the 3D scene uses (x, z, -y). */
export type PlanPoint = readonly [number, number];
export type Room = {
  id: string;
  label: string;
  /** Net area measured on the model section, m². */
  area?: number;
  /** Label position on the plan. */
  at: PlanPoint;
  /** Standing point and look target of the interior view. */
  stand?: PlanPoint;
  look?: PlanPoint;
  /** The model has no doorway to this room: enter from above. */
  descend?: true;
  /** Points crossed from the entrance to the standing point. */
  via?: readonly PlanPoint[];
};
export type Unit = {
  id: string;
  label: string;
  outline: readonly PlanPoint[];
  entrance: PlanPoint;
  /** Hallways and closets without a label, m². */
  passages: number;
  rooms: readonly Room[];
};
export type Floor = {
  id: FloorId;
  label: string;
  short: string;
  /** Finished floor height in the model, metres. */
  base: number;
  /** Extent used by hover and framing: minX, minY, maxX, maxY. */
  body: readonly [number, number, number, number];
  loggias?: readonly (readonly [number, number, number, number])[];
  /** Baked asset; identical floors share it at a different height. */
  asset: { name: string; lift: number };
  note: string;
  units: readonly Unit[];
};
export const floorIds = ["PT", "P1", "P2", "P3", "P4"] as const;
export type FloorId = (typeof floorIds)[number];
export type Focus = { floor?: FloorId; unit?: string; room?: string };

const mirrorAxis = 3.14;
const flip = ([x, y]: PlanPoint): PlanPoint => [x, mirrorAxis - y];

function mirrored(unit: Unit, id: string, label: string): Unit {
  return {
    id,
    label,
    outline: unit.outline.map(flip),
    passages: unit.passages,
    entrance: flip(unit.entrance),
    rooms: unit.rooms.map((room) => ({
      ...room,
      at: flip(room.at),
      stand: room.stand && flip(room.stand),
      look: room.look && flip(room.look),
      via: room.via?.map(flip),
    })),
  };
}

const west: Unit = {
  id: "A",
  label: "Alloggio A",
  outline: [
    [-5.56, 3.97],
    [-0.38, 3.97],
    [-0.38, 13],
    [-5.56, 13],
  ],
  entrance: [-1.65, 4.1],
  passages: 2.4,
  rooms: [
    {
      id: "soggiorno",
      label: "Soggiorno e cucina",
      area: 16,
      at: [-3.1, 6.55],
      stand: [-1.75, 4.75],
      look: [-4.3, 6.9],
      via: [],
    },
    {
      id: "bagno",
      label: "Bagno",
      area: 4.2,
      at: [-3.7, 8.35],
      stand: [-2.35, 7.98],
      look: [-3.7, 8.95],
      via: [
        [-1.65, 6.2],
        [-1.65, 7.75],
        [-1.6, 8.3],
      ],
    },
    {
      id: "camera",
      label: "Camera",
      area: 14.2,
      at: [-2.3, 11.6],
      stand: [-1.7, 11.9],
      look: [-4.2, 10.2],
      via: [
        [-1.65, 6.2],
        [-1.65, 7.75],
        [-1.65, 9.4],
      ],
    },
    { id: "loggia", label: "Loggia", at: [-6.5, 7.35] },
  ],
};

const eastRooms = (dy: number): readonly Room[] => [
  {
    id: "soggiorno",
    label: "Soggiorno e cucina",
    area: dy ? 21 : 24.2,
    at: [2.1, 3.7],
    stand: [0.95, 2.85],
    look: [4.4, 4.9],
    via: [],
  },
  {
    id: "bagno",
    label: "Bagno",
    area: 3.4,
    at: [0.6, 7.5],
    stand: [1.15, 7.68],
    look: [0.2, 6.6],
    via: [
      [1.9, 4.6],
      [1.93, 6.3],
      [1.93, 7.4],
    ],
  },
  {
    id: "camera",
    label: "Camera matrimoniale",
    area: 13.1,
    at: [4.05, 7.45],
    stand: [4.9, 7.25],
    look: [3.2, 9.7],
    via: [
      [1.9, 4.6],
      [1.93, 6.3],
      [1.93, 7.45],
    ],
  },
  {
    id: "cameretta",
    label: "Camera singola",
    area: 9.8,
    at: [1.35, 10.2],
    stand: [1.75, 9.25],
    look: [0.75, 11.9],
    via: [
      [1.9, 4.6],
      [1.93, 6.3],
      [1.93, 8.8],
    ],
  },
  { id: "servizio", label: "Secondo bagno", area: 3.7, at: [3.95, 11.6] },
  { id: "loggia", label: "Loggia", at: [7.2, 5.2] },
];

const east: Unit = {
  id: "B",
  label: "Alloggio B",
  outline: [
    [0.02, 1.57],
    [5.84, 1.57],
    [5.84, 13],
    [-0.38, 13],
    [-0.38, 3.97],
    [0.02, 3.97],
  ],
  entrance: [0.22, 2.75],
  passages: 2.3,
  rooms: eastRooms(0),
};

/** In the southern unit the model also opens a door to the second bathroom. */
const southEast: Unit = (() => {
  const unit = mirrored(east, "C", "Alloggio C");
  return {
    ...unit,
    rooms: unit.rooms.map((room) =>
      room.id === "servizio"
        ? {
            ...room,
            stand: flip([4.2, 11.42]),
            look: flip([3.1, 12.15]),
            via: [
              [1.9, 4.6],
              [1.93, 6.3],
              [1.93, 7.45],
              [3.0, 7.45],
              [4.95, 8.2],
              [4.6, 10.4],
              [3.95, 10.9],
            ].map((p) => flip(p as [number, number])),
          }
        : room,
    ),
  };
})();

const typical = [
  west,
  east,
  southEast,
  mirrored(west, "D", "Alloggio D"),
] as const;
const typicalLoggias = [
  [-7.4, 3.9, -5.56, 9.9],
  [-7.4, -6.9, -5.56, -0.9],
  [5.84, -3.4, 8.5, 6.3],
] as const;

export const floors: readonly Floor[] = [
  {
    id: "PT",
    label: "Piano terra",
    short: "T",
    base: 0,
    body: [-5.56, -9.87, 5.84, 13],
    asset: { name: "PT", lift: 0 },
    note: "Ingresso, vano scala, autorimesse e cantine",
    units: [],
  },
  {
    id: "P1",
    label: "Primo piano",
    short: "1",
    base: 2.95,
    body: [-5.56, -9.87, 5.84, 13],
    loggias: typicalLoggias,
    asset: { name: "P1", lift: 0 },
    note: "Quattro alloggi attorno al vano scala",
    units: typical,
  },
  {
    id: "P2",
    label: "Secondo piano",
    short: "2",
    base: 6.05,
    body: [-5.56, -9.87, 5.84, 13],
    loggias: typicalLoggias,
    asset: { name: "P1", lift: 3.1 },
    note: "Quattro alloggi, stessa pianta del primo piano",
    units: typical,
  },
  {
    id: "P3",
    label: "Terzo piano",
    short: "3",
    base: 9.15,
    body: [-5.56, -8.87, 5.84, 13],
    loggias: typicalLoggias,
    asset: { name: "P3", lift: 0 },
    note: "Quattro alloggi, con il fronte sud arretrato",
    units: [
      west,
      {
        ...east,
        outline: [
          [0.02, 2.19],
          [5.84, 2.19],
          [5.84, 13],
          [-0.38, 13],
          [-0.38, 3.97],
          [0.02, 3.97],
        ],
        rooms: eastRooms(0.6),
      },
      {
        id: "C",
        label: "Alloggio C",
        outline: [
          [0.02, 2.19],
          [5.84, 2.19],
          [5.84, -8.83],
          [-0.38, -8.83],
          [-0.38, -0.83],
          [0.02, -0.83],
        ],
        entrance: [0.22, 0.35],
        passages: 1.7,
        rooms: [
          {
            id: "soggiorno",
            label: "Soggiorno e cucina",
            area: 17.5,
            at: [2.05, 0.35],
            stand: [0.9, 0.3],
            look: [4.6, -0.1],
            via: [],
          },
          {
            id: "bagno",
            label: "Bagno",
            area: 3.4,
            at: [0.5, -2.2],
            stand: [1.15, -1.98],
            look: [0.2, -3.05],
            via: [
              [1.9, -0.6],
              [1.93, -1.65],
              [1.93, -2.2],
            ],
          },
          {
            id: "camera",
            label: "Camera matrimoniale",
            area: 14,
            at: [4.0, -3.1],
            stand: [3.05, -2.75],
            look: [4.3, -5.2],
            via: [
              [1.9, -0.6],
              [1.93, -1.65],
              [1.93, -2.75],
            ],
          },
          {
            id: "servizio",
            label: "Secondo bagno",
            area: 4.2,
            at: [3.9, -7.35],
            stand: [3.3, -7.15],
            look: [4.9, -7.8],
            via: [
              [1.9, -0.6],
              [1.93, -1.65],
              [1.93, -2.75],
              [3.0, -2.95],
              [5.0, -3.8],
              [4.75, -6.1],
              [3.95, -6.6],
            ],
          },
          {
            id: "cameretta",
            label: "Seconda camera",
            area: 13.2,
            at: [1.35, -4.6],
            stand: [1.75, -4.0],
            look: [0.8, -6.6],
            via: [
              [1.9, -0.6],
              [1.93, -1.65],
              [1.93, -3.4],
            ],
          },
          { id: "loggia", label: "Loggia", at: [7.2, -1.1] },
        ],
      },
      {
        id: "D",
        label: "Alloggio D",
        outline: [
          [-5.56, -0.83],
          [-0.38, -0.83],
          [-0.38, -8.83],
          [-5.56, -8.83],
        ],
        entrance: [-1.65, -0.95],
        passages: 2.2,
        rooms: [
          {
            id: "soggiorno",
            label: "Soggiorno e cucina",
            area: 15.4,
            at: [-3.1, -3.4],
            stand: [-1.75, -1.6],
            look: [-4.3, -3.7],
            via: [],
          },
          {
            id: "camera",
            label: "Camera",
            area: 11.2,
            at: [-3.6, -5.6],
            stand: [-2.6, -5.35],
            look: [-4.2, -7.3],
            via: [
              [-1.6, -3.0],
              [-1.55, -4.45],
              [-1.5, -5.25],
            ],
          },
          {
            id: "bagno",
            label: "Bagno",
            area: 3.4,
            at: [-1.28, -7.0],
            stand: [-1.55, -6.28],
            look: [-0.95, -7.4],
            via: [
              [-1.6, -3.0],
              [-1.55, -4.45],
              [-1.5, -5.6],
            ],
          },
          { id: "loggia", label: "Loggia", at: [-6.5, -4.6] },
        ],
      },
    ],
  },
  {
    id: "P4",
    label: "Quarto piano",
    short: "4",
    base: 12.25,
    body: [-5.56, -7, 5.84, 13],
    // Terraces around the set-back top floor, only used to frame the plan.
    loggias: [[-5.56, -10.4, 8, 13.4]],
    asset: { name: "P4", lift: 0 },
    note: "Due alloggi con ampie terrazze",
    units: [
      {
        id: "A",
        label: "Alloggio A",
        outline: [
          [-5.56, 2.45],
          [1.45, 2.45],
          [1.45, 4.3],
          [3.32, 4.3],
          [3.32, 10.22],
          [-1.27, 10.22],
          [-1.27, 13],
          [-5.56, 13],
        ],
        entrance: [-1.1, 2.6],
        passages: 4.5,
        rooms: [
          {
            id: "soggiorno",
            label: "Soggiorno e cucina",
            area: 25.5,
            at: [0.7, 7.2],
            stand: [-1.05, 5.0],
            look: [1.7, 7.6],
            via: [[-1.05, 3.4]],
          },
          {
            id: "bagno",
            label: "Bagno",
            area: 3.3,
            at: [-3.75, 6.2],
            stand: [-3.05, 5.82],
            look: [-4.1, 6.75],
            via: [
              [-1.05, 3.4],
              [-1.1, 6.3],
              [-1.7, 6.35],
              [-2.3, 6.5],
              [-2.9, 6.3],
            ],
          },
          {
            id: "camera",
            label: "Camera matrimoniale",
            area: 12.8,
            at: [-3.0, 8.35],
            stand: [-2.2, 7.8],
            look: [-4.0, 9.9],
            via: [
              [-1.05, 3.4],
              [-1.1, 6.3],
              [-1.7, 6.35],
              [-2.2, 6.6],
              [-2.2, 7.2],
            ],
          },
          {
            id: "servizio",
            label: "Secondo bagno",
            area: 4.3,
            at: [-3.4, 11.7],
            stand: [-2.35, 11.6],
            look: [-4.4, 12.1],
            via: [
              [-1.05, 3.4],
              [-1.1, 6.3],
              [-1.7, 6.35],
              [-2.2, 6.6],
              [-2.2, 9.5],
              [-2.2, 11.1],
            ],
          },
          {
            id: "cameretta",
            label: "Seconda camera",
            area: 9.3,
            at: [-2.45, 4.7],
            stand: [-2.25, 4.95],
            look: [-4.2, 3.4],
            via: [
              [-1.05, 3.4],
              [-1.1, 6.3],
              [-1.7, 6.35],
              [-2.25, 6.2],
              [-2.25, 5.45],
            ],
          },
          { id: "terrazza", label: "Terrazza", at: [4.5, 9.4] },
        ],
      },
      {
        id: "B",
        label: "Alloggio B",
        outline: [
          [0.02, 2.3],
          [1.45, 2.3],
          [1.45, 4.3],
          [5.84, 4.3],
          [5.84, -4.33],
          [1.25, -4.33],
          [1.25, -7],
          [-5.56, -7],
          [-5.56, -0.83],
          [0.02, -0.83],
        ],
        entrance: [0.22, 0.35],
        passages: 5.5,
        rooms: [
          {
            id: "soggiorno",
            label: "Soggiorno e cucina",
            area: 24.7,
            at: [2.0, -3.1],
            stand: [1.75, 0.0],
            look: [4.0, -2.6],
            via: [[1.1, 0.35]],
          },
          {
            id: "studio",
            label: "Camera singola",
            area: 8,
            at: [3.3, 2.75],
            stand: [2.05, 2.6],
            look: [4.6, 3.6],
            via: [
              [1.1, 0.35],
              [2.0, 0.9],
              [2.05, 2.0],
            ],
          },
          {
            id: "bagno",
            label: "Bagno",
            area: 3.1,
            at: [0.52, -1.5],
            stand: [0.05, -2.3],
            look: [0.95, -1.3],
            descend: true,
          },
          {
            id: "camera",
            label: "Camera matrimoniale",
            area: 13.2,
            at: [-3.9, -3.3],
            stand: [-0.9, -3.3],
            look: [-4.2, -2.2],
            descend: true,
          },
          {
            id: "cameretta",
            label: "Seconda camera",
            area: 10.5,
            at: [-0.6, -5.1],
            stand: [0.25, -4.45],
            look: [-2.2, -5.9],
            descend: true,
          },
          { id: "terrazza", label: "Terrazza", at: [2.6, -7.9] },
        ],
      },
    ],
  },
];

export const floorById = (id: string | undefined) =>
  floors.find((floor) => floor.id === id);

export const unitArea = (unit: Unit) =>
  Math.round(
    unit.rooms.reduce((sum, room) => sum + (room.area ?? 0), unit.passages),
  );

export const unitCount = (floor: Floor) =>
  floor.units.length ? `${floor.units.length} alloggi` : "Parti comuni";

/** Keep only a focus that exists: floor, then unit, then an enterable room. */
export function resolveFocus(value: {
  floor?: string;
  unit?: string;
  room?: string;
}): Focus {
  const floor = floorById(value.floor);
  if (!floor) return {};
  const unit = floor.units.find((item) => item.id === value.unit);
  if (!unit) return { floor: floor.id };
  const room = unit.rooms.find((item) => item.id === value.room && item.stand);
  return { floor: floor.id, unit: unit.id, ...(room && { room: room.id }) };
}
