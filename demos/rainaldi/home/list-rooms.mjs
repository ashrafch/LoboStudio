// Write the standing points of every room for scripts/rainaldi/room-panos.py.
//   node home/list-rooms.mjs   (from demos/rainaldi)
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { floors } from "../../../components/explorer/floors.ts";

const list = {};
for (const floor of floors)
  list[floor.id] = floor.units.flatMap((unit) =>
    unit.rooms
      .filter((room) => room.stand)
      .map((room) => ({
        id: unit.id + "-" + room.id,
        label: room.label,
        stand: room.stand,
        look: room.look,
      })),
  );
writeFileSync(
  fileURLToPath(
    new URL(
      "../../../assets/3d-building/processed/floors/rooms.json",
      import.meta.url,
    ),
  ),
  JSON.stringify(list, null, 1),
);
for (const [id, rooms] of Object.entries(list))
  console.log(id, rooms.length, rooms.map((room) => room.id).join(" "));
