"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { ABOUT, CAPABILITIES, SITE } from "../../lib/content";
import AsciiStage from "./AsciiStage";
import CubePad from "./CubePad";
import Hud, { type Act } from "./Hud";
import Journey from "./Journey";
import Loader from "./Loader";
import Deck from "./Deck";
import styles from "./site.module.css";

// Order matters: the stage reads [data-act] sections in this order.
const ACTS: Act[] = [
  { id: "hello", label: "hello" },
  { id: "about", label: "about" },
  { id: "experience", label: "experience" },
  { id: "work", label: "work" },
  { id: "contact", label: "say hi" },
];

const SIDES = [
  {
    label: "developer",
    file: "developer.txt",
    text: "i took up computing in sec 3 and ever since then i've been pursuing this field. i also love spamming hackathons and building side projects, hopefully these get me into MANGO (iykyk) one day.",
    skills: CAPABILITIES[0].items,
  },
  {
    label: "ai tinkerer",
    file: "ai-tinkerer.txt",
    text: (
      <>
        whoaa ai is moving so fast, it&apos;s hard to keep up sometimes but i try to stay updated with the latest ai tools and
        techniques. purchased huggingface&apos;s{" "}
        <a href="https://pollen-robotics.com/microduck/" target="_blank" rel="noopener noreferrer">microduck</a>{" "}
        recently and i hope to do something cool with it!
      </>
    ),
    skills: [...CAPABILITIES[1].items, ...CAPABILITIES[2].items.slice(0, 3)],
  },
  {
    label: "human",
    file: "human.txt",
    text: "you'd never know but i got rejected from all the unis i applied for during my first year. after that, i've been grinding my ass off and building my portfolio. now i'm in NUS! okay on a more chill note, outside of coding, i've been trying to get myself into different stuff like running and cooking. i hope to run a marathon someday!",
    skills: ["Singapore", "NUS Business AI Systems", "hackathons", "side quests", "larping"],
  },
];

export default function AsciiSite({ className }: { className?: string }) {
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [stageOn, setStageOn] = useState(false);
  const [load, setLoad] = useState({ done: 0, step: "waking the printer" });
  const [side, setSide] = useState(0);
  const current = SIDES[side];

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % SIDES.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + SIDES.length) % SIDES.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = SIDES.length - 1;
    else return;
    event.preventDefault();
    setSide(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className={`${styles.site} ${className ?? ""}`} data-stage={stageOn ? "on" : undefined}>
      <Loader done={load.done} step={load.step} />
      <AsciiStage className={styles.stage} onReady={setStageOn} onProgress={(done, step) => setLoad({ done, step })} />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Hud acts={ACTS} />

      <main id="main-content" className={styles.main} tabIndex={-1}>
        {/* hello: the portrait is drawn by the stage into the anchor */}
        <section id="hello" data-act className={`${styles.section} ${styles.hero}`} aria-labelledby="hello-title">
          <div className={styles.heroCopy}>
            <h1 id="hello-title" className={styles.heroTitle}>
              <span>hey, i&apos;m</span>
              {/* drawn by the stage in 3D ASCII; the text itself stays for readers and selection */}
              <span className={styles.heroName} data-anchor="name">Jovan.</span>
            </h1>
            <p className={styles.lede}>
              a developer turning complex ai and data into products people actually use.
              welcome to my little larp corner of the internet.
            </p>
            <div className={styles.ctas}>
              <a href="#work" className={styles.btnInk}>see the work</a>
              <a href="#contact" className={styles.btnLine}>say hi</a>
            </div>
          </div>
          <div className={styles.portrait} data-anchor="portrait" role="img" aria-label="Jovan, drawn in text characters" />
          <div className={styles.heroMeta}>
            <span>{SITE.location}, NUS Business AI Systems</span>
            <span>portfolio v6, 2026</span>
            <span>scroll<span className={styles.caret}>_</span></span>
          </div>
        </section>

        {/* about: a puzzle cube to turn and solve */}
        <section id="about" data-act className={styles.section} aria-labelledby="about-title">
          <div className={styles.aboutGrid}>
            <div>
              <h2 id="about-title" className={styles.display}>i build to learn, and learn to build better.</h2>
              <div className={styles.terminal}>
                <div className={styles.termTabs} role="tablist" aria-label="Get to know Jovan">
                  {SIDES.map((s, index) => (
                    <button
                      key={s.label}
                      ref={el => { tabs.current[index] = el; }}
                      id={`side-tab-${index}`}
                      type="button"
                      role="tab"
                      aria-selected={side === index}
                      aria-controls="side-panel"
                      tabIndex={side === index ? 0 : -1}
                      onClick={() => setSide(index)}
                      onKeyDown={event => onTabKey(event, index)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div id="side-panel" role="tabpanel" aria-labelledby={`side-tab-${side}`} tabIndex={0} className={styles.termBody}>
                  <p className={styles.prompt}>$ cat {current.file}</p>
                  <p>{current.text}</p>
                  <ul className={styles.chips} aria-label="Skills and interests">
                    {current.skills.map(skill => <li key={skill}>{skill}</li>)}
                  </ul>
                </div>
              </div>
            </div>
            <div className={styles.aboutSide}>
              <CubePad />
              <p className={styles.tally}>6 hackathon wins, 4+ years building, 2 internships and 1 braincell left.</p>
            </div>
          </div>
        </section>

        {/* experience: pinned, one card per stop, each company's logo drawn opposite it */}
        <Journey />

        {/* work: a pinned landscape the projects travel through */}
        <section id="work" data-act className={styles.work} aria-labelledby="work-title">
          <Deck
            title={<>
              <h2 id="work-title" className={styles.display}>things i&apos;ve put into the world.</h2>
              <p className={styles.deckLede}>big brain ideas, weekend experiments, and a few sleepless nights.</p>
            </>}
          />
          <div id="milestones" tabIndex={-1} className={styles.log}>
            <p className={styles.prompt}>$ git log --milestones</p>
            <ul>
              {ABOUT.achievements.map(item => (
                <li key={item.title}>
                  <span>{item.year}</span>
                  {item.href
                    ? <a href={item.href} target="_blank" rel="noopener noreferrer">{item.title}</a>
                    : <span>{item.title}</span>}
                </li>
              ))}
            </ul>
            <a className={styles.more} href={SITE.github} target="_blank" rel="noopener noreferrer">more on github</a>
          </div>
        </section>

        {/* contact: a hand waves hello */}
        <section id="contact" data-act className={`${styles.section} ${styles.contact}`} aria-labelledby="contact-title">
          <div className={styles.contactInner}>
            <div className={styles.hand} data-anchor="hand" aria-hidden="true" />
            <h2 id="contact-title" className={styles.contactTitle}>say hello.</h2>
            <p>want to do a hackathon? recruiting? or just want to chat? i&apos;m always open to new opportunities!</p>
            <a className={styles.email} href={`mailto:${SITE.email}`}>{SITE.email}</a>
            <ul className={styles.socials}>
              <li><a href={SITE.github} target="_blank" rel="noopener noreferrer">github</a></li>
              <li><a href={SITE.linkedin} target="_blank" rel="noopener noreferrer">linkedin</a></li>
              <li><a href={`mailto:${SITE.email}`}>email</a></li>
            </ul>
          </div>
          <footer className={styles.footer}>
            <span>© {new Date().getFullYear()} jovan tan</span>
            <span>built with a packet of milo at 2am</span>
            <a href="#hello">back to top</a>
          </footer>
        </section>
      </main>
    </div>
  );
}
