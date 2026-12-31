import {
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  TextureLoader,
  type Texture,
} from "three";
import type { Floor, Room, Unit } from "../../../components/explorer/floors";
import { cut } from "./cutaway";

/** Must match the camera of scripts/rainaldi/room-panos.py. */
export const eye = 1.5;
const base = "/__rainaldi/floors/rooms/";
/** C and D are B and A mirrored north to south in the typical floor. */
const twins: Record<string, string> = { C: "B", D: "A" };

export type RoomView = { map: Texture; at: [number, number, number, number] };

/** 360° views on demand. A room without its picture keeps the baked light. */
export function createRoomViews(
  compact: boolean,
  anisotropy: number,
  warm: (map: Texture) => Promise<void>,
) {
  const pending = new Map<string, Promise<Texture | null>>();
  const recent: string[] = [];

  function source(floor: Floor, unit: Unit, room: Room) {
    const twin = floor.asset.name === "P1" ? twins[unit.id] : undefined;
    return {
      name: `${floor.asset.name}-${twin ?? unit.id}-${room.id}`,
      turned: Boolean(twin),
    };
  }

  function fetch(name: string) {
    let job = pending.get(name);
    if (!job) {
      job = new TextureLoader()
        .loadAsync(base + name + (compact ? "-2k.webp" : ".webp"))
        .then(async (map) => {
          // Sampled after tone mapping: the values are already for the screen.
          map.colorSpace = NoColorSpace;
          map.wrapS = RepeatWrapping;
          map.minFilter = LinearMipmapLinearFilter;
          map.magFilter = LinearFilter;
          map.anisotropy = Math.min(4, anisotropy);
          await warm(map);
          return map;
        })
        .catch(() => null);
      pending.set(name, job);
    }
    recent.splice(0, recent.length, ...recent.filter((n) => n !== name), name);
    // Keep the rooms around the visitor, not the whole building.
    while (recent.length > (compact ? 3 : 6)) {
      const old = recent.shift()!;
      const gone = pending.get(old);
      pending.delete(old);
      void gone?.then((map) => {
        if (map && map !== cut.uPanoA.value && map !== cut.uPanoB.value)
          map.dispose();
      });
    }
    return job;
  }

  return {
    async load(floor: Floor, unit: Unit, room: Room): Promise<RoomView | null> {
      if (!room.stand) return null;
      const { name, turned } = source(floor, unit, room);
      const map = await fetch(name);
      const [x, y] = room.stand;
      return map && { map, at: [x, floor.base + eye, -y, turned ? -1 : 1] };
    },
    dispose() {
      for (const job of pending.values())
        void job.then((map) => map?.dispose());
      pending.clear();
    },
  };
}
