import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { chapters, chapterAt } from "./chapters";
import "./style.css";

const Stage = lazy(() => import("./Stage"));
function useQuery(query: string) {
  const [media] = useState(() => matchMedia(query));
  return useSyncExternalStore(
    useCallback(
      (cb) => {
        media.addEventListener("change", cb);
        return () => media.removeEventListener("change", cb);
      },
      [media],
    ),
    () => media.matches,
  );
}
class Boundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Brand() {
  return (
    <span className="brand">
      Lobo<span>Studio</span>
    </span>
  );
}
function App() {
  const section = useRef<HTMLElement>(null);
  const reduced = useQuery("(prefers-reduced-motion: reduce)");
  const compact = useQuery("(max-width: 800px), (max-height: 440px)");
  const [failed, setFailed] = useState(false),
    [ready, setReady] = useState(false),
    [index, setIndex] = useState(0);
  const active = useRef(0);
  const still = reduced || failed;
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const n = chapterAt(value);
    if (n !== active.current) {
      active.current = n;
      setIndex(n);
    }
  });
  const onReady = useCallback(() => setReady(true), []);
  const onFailure = useCallback(() => setFailed(true), []);
  const chapter = chapters[still ? 0 : index];
  function jump(n: number) {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top:
        top +
        (el.offsetHeight -
          el.querySelector<HTMLElement>(".plate")!.offsetHeight) *
          (chapters[n].at + (n === 0 ? 0 : 0.001)),
    });
  }
  return (
    <main>
      <a className="skip" href="#scheda">
        Salta alla scheda del modello
      </a>
      <section
        ref={section}
        className={still ? "sequence still" : "sequence"}
        aria-label="Rainaldi, percorso architettonico"
        data-ready={still ? "static" : ready ? "yes" : "loading"}
        data-scene={still ? 0 : index}
      >
        <div className="plate">
          <header>
            <Brand />
            <a href="/">
              Ispeziona il modello <span aria-hidden="true">↗</span>
            </a>
          </header>
          <div className="image-field" aria-hidden="true">
            {(!ready || still) && (
              <img className="cover" src="/poster.webp" alt="" />
            )}
            {!still && (
              <Boundary onFailure={onFailure}>
                <Suspense fallback={null}>
                  <Stage
                    progress={scrollYProgress}
                    compact={compact}
                    onReady={onReady}
                    onFailure={onFailure}
                  />
                </Suspense>
              </Boundary>
            )}
          </div>
          <div className="copy">
            <div className="folio">
              <span className="rule" />
              Architettura{" "}
              <span className="folio-index">
                {String((still ? 0 : index) + 1).padStart(2, "0")} / 05
              </span>
            </div>
            <motion.div
              key={chapter.title}
              initial={still ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.2, 0.65, 0.25, 1] }}
            >
              <h1>{chapter.title}</h1>
              <p>{chapter.text}</p>
            </motion.div>
          </div>
          <div className="rail">
            {still ? (
              <a className="scroll-hint" href="#scheda">
                Leggi la scheda ↓
              </a>
            ) : (
              <>
                <div className="rail-head">
                  <span>
                    {index === 0
                      ? "Scorri per esplorare"
                      : "Percorso architettonico"}{" "}
                    <span aria-hidden="true">↓</span>
                  </span>
                  <a href="#scheda">Scheda del modello ↘</a>
                </div>
                <div className="track">
                  <motion.div style={{ scaleX: scrollYProgress }} />
                </div>
                <nav aria-label="Capitoli">
                  {chapters.map((ch, i) => (
                    <button
                      key={ch.nav}
                      onClick={() => jump(i)}
                      aria-current={index === i ? "step" : undefined}
                    >
                      <small>0{i + 1}</small> {ch.nav}
                    </button>
                  ))}
                </nav>
              </>
            )}
          </div>
        </div>
      </section>
      <article id="scheda" tabIndex={-1}>
        <figure>
          <img
            src="/poster.webp"
            width="1280"
            height="660"
            alt="Rainaldi in tre quarti, con i balconi sovrapposti e i pannelli sulla copertura"
          />
          <figcaption>Rainaldi · Vista d’insieme</figcaption>
        </figure>
        <div>
          <div className="folio">
            <span className="rule" />
            Scheda del modello
          </div>
          <h2>Rainaldi</h2>
          <p>
            Il modello Vectorworks riunisce involucro, logge e copertura. Nella
            vista libera puoi osservare ogni prospetto, ruotare l’edificio e
            ingrandire i dettagli.
          </p>
          <a className="cta" href="/">
            Apri la vista libera <span aria-hidden="true">↗</span>
          </a>
          {still && (
            <ol className="transcript">
              {chapters.slice(1).map((ch) => (
                <li key={ch.nav}>
                  <strong>{ch.title}.</strong> {ch.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      </article>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
