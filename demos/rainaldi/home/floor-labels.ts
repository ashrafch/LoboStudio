import { Vector3, type Camera } from "three";

type Label = {
  point: Vector3;
  title: string;
  note?: string;
  strong?: boolean;
  action?: () => void;
  hover?: (on: boolean) => void;
};

/** Text over the canvas. The site offers the same choices as HTML controls,
 * so these stay out of the accessibility tree. */
export function createLabels(host: HTMLElement) {
  borrowFonts();
  const layer = document.createElement("div");
  layer.className = "labels";
  layer.setAttribute("aria-hidden", "true");
  const flag = document.createElement("div");
  flag.className = "flag";
  flag.innerHTML = "<i></i><p><b></b><span></span></p>";
  layer.append(flag);
  host.append(layer);
  let items: { label: Label; node: HTMLElement; w: number; h: number }[] = [];
  const p = new Vector3();

  return {
    set(labels: Label[]) {
      for (const { node } of items) node.remove();
      items = labels.map((label, i) => {
        const node = document.createElement(label.action ? "button" : "div");
        if (node instanceof HTMLButtonElement) {
          node.type = "button";
          node.tabIndex = -1;
        }
        node.className = "label" + (label.strong ? " strong" : "");
        node.style.setProperty("--i", String(i));
        const title = document.createElement("b");
        title.textContent = label.title;
        node.append(title);
        if (label.note) {
          const note = document.createElement("span");
          note.textContent = label.note;
          node.append(note);
        }
        if (label.action) node.addEventListener("click", label.action);
        if (label.hover) {
          node.addEventListener("pointerenter", () => label.hover?.(true));
          node.addEventListener("pointerleave", () => label.hover?.(false));
        }
        layer.append(node);
        return { label, node, w: node.offsetWidth, h: node.offsetHeight };
      });
    },
    update(camera: Camera, width: number, height: number) {
      const placed: { x: number; y: number; w: number; h: number }[] = [];
      for (const { label, node, w, h } of items) {
        p.copy(label.point).project(camera);
        const x = ((p.x + 1) / 2) * width;
        let y = ((1 - p.y) / 2) * height;
        // Small rooms sit close together: move a covered label just below.
        for (const other of placed)
          if (
            Math.abs(x - other.x) < (w + other.w) / 2 + 3 &&
            Math.abs(y - other.y) < (h + other.h) / 2 + 3
          )
            y = other.y + (h + other.h) / 2 + 4;
        placed.push({ x, y, w, h });
        node.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        node.style.visibility = p.z < 1 ? "visible" : "hidden";
      }
    },
    flag(at: { x: number; y: number } | null, title = "", note = "") {
      flag.toggleAttribute("data-on", Boolean(at));
      if (!at) return;
      const room = layer.clientWidth - at.x;
      flag.toggleAttribute("data-left", room < 190);
      flag.style.transform = `translate(${at.x}px, ${at.y}px)`;
      flag.querySelector("b")!.textContent = title;
      flag.querySelector("span")!.textContent = note;
    },
    dispose: () => layer.remove(),
  };
}

/** Reuse the site's own font files inside the same-origin frame. */
function borrowFonts() {
  try {
    const faces: string[] = [];
    for (const sheet of Array.from(parent.document.styleSheets)) {
      const from = sheet.href ?? parent.location.href;
      for (const rule of Array.from(sheet.cssRules))
        if (
          rule instanceof
          (parent as unknown as typeof globalThis).CSSFontFaceRule
        )
          faces.push(
            rule.cssText.replace(
              /url\("?([^")]+)"?\)/g,
              (_, url: string) => `url("${new URL(url, from).href}")`,
            ),
          );
    }
    const style = document.createElement("style");
    const family = parent.getComputedStyle(parent.document.body).fontFamily;
    style.textContent = faces.join("\n") + `\n.labels{font-family:${family}}`;
    document.head.append(style);
  } catch {
    /* The labels fall back to the system font. */
  }
}
