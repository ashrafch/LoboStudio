import { describe, expect, it } from "vitest";
import {
  floors,
  resolveFocus,
  unitArea,
} from "../../components/explorer/floors";

const inside = (
  [x, y]: readonly [number, number],
  outline: readonly (readonly [number, number])[],
) => {
  let within = false;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      within = !within;
  });
  return within;
};

describe("piani del modello Rainaldi", () => {
  it("accetta solo piani, alloggi e ambienti esistenti", () => {
    expect(resolveFocus({ floor: "P9" })).toEqual({});
    expect(resolveFocus({ floor: "P2", unit: "Z" })).toEqual({ floor: "P2" });
    expect(resolveFocus({ unit: "A" })).toEqual({});
    // The loggia is labelled but has no interior view.
    expect(resolveFocus({ floor: "P2", unit: "B", room: "loggia" })).toEqual({
      floor: "P2",
      unit: "B",
    });
    expect(resolveFocus({ floor: "P2", unit: "B", room: "camera" })).toEqual({
      floor: "P2",
      unit: "B",
      room: "camera",
    });
  });

  it("tiene ogni punto di vista e il suo percorso dentro l’alloggio", () => {
    for (const floor of floors)
      for (const unit of floor.units)
        for (const room of unit.rooms)
          for (const point of [
            ...(room.stand ? [room.stand] : []),
            ...(room.via ?? []),
          ])
            expect(
              inside(point, unit.outline),
              `${floor.id} ${unit.id} ${room.id} ${point}`,
            ).toBe(true);
  });

  it("specchia le superfici dei piani tipo", () => {
    const [a, b, c, d] = floors.find((item) => item.id === "P1")!.units;
    expect(unitArea(a)).toBe(37);
    expect(unitArea(b)).toBe(57);
    expect(unitArea(d)).toBe(unitArea(a));
    expect(unitArea(c)).toBe(unitArea(b));
  });
});
