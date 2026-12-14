import Skills from "./Skills";
import GitLog from "./GitLog";
import Terminal from "./Terminal";
import { inView, morph } from "./morph";
import { ThemeToggle } from "./theme";
import { credentials } from "./credentials";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { email, github, linkedin, xProfile, projects, type Project } from "./data";

const resume = "/documents/tousif-rahman-anto-resume.pdf";

function Arrow() {
  return <svg aria-hidden="true" className="arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 18 18 6M8 6h10v10" /></svg>;
}
function Cmd({ children }: { children: string }) {
  return <p className="cmd" aria-hidden="true">{children}</p>;
}
const unit = (project: Project) => `${project.id}.service`;
function Status({ project }: { project: Project }) {
  return project.live
    ? <span className="state is-running"><span className="dot" aria-hidden="true" />active (running)</span>
    : <span className="state is-inactive"><span className="dot" aria-hidden="true" />inactive (source only)</span>;
}
function ProjectNotes({ project }: { project: Project }) {
  return <>
    <p className="case-intro">{project.summary}</p>
    {[
      ["The challenge", project.challenge],
      ["What I built", project.approach],
      ["Details & scope", project.detail],
    ].map(([heading, body]) => (
      <div className="case-note" key={heading}>
        <h3>{heading}</h3><p>{body}</p>
      </div>
    ))}
    <p className="requires"><span aria-hidden="true">Requires=</span>{project.stack.join(" ")}</p>
    <div className="project-links">
      {project.live && <a href={project.live} target="_blank" rel="noreferrer">Live site <Arrow /></a>}
      <a href={project.repo} target="_blank" rel="noreferrer">View source <Arrow /></a>
    </div>
  </>;
}
function Clock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () =>
      setTime(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" }).format(new Date()));
    update();
    const timer = setInterval(update, 30000);
    return () => clearInterval(timer);
  }, []);
  return <span>Dhaka, Bangladesh <span className="clock-time">{time}</span></span>;
}
const isIllustration = (project: Project) =>
  ["afk", "medipay", "blog", "geomap", "workshop"].includes(project.id);
function Preview({ project, eager }: { project: Project; eager?: boolean }) {
  const illustration = isIllustration(project);
  return <>
    <img
      src={`/images/${project.id}.${illustration ? "svg" : "jpg"}`}
      alt={`${project.title} ${illustration ? "interface illustration" : "website preview"}`}
      width="1440"
      height="1000"
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager && project.id === "codeswitch" ? "high" : "auto"}
    />
    {illustration && <span className="preview-caption">Interface illustration · Sample data</span>}
  </>;
}
function CaseStudy({ project, open, close }: { project: Project | null; open: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!open) node.close();
    else if (!node.open) {
      node.showModal();
      node.scrollTop = 0;
    }
  }, [open]);
  return (
    <dialog ref={dialog} className="case-dialog" onCancel={close}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }} aria-labelledby="case-title">
      {project && (
        <div className="case-content">
          <div className="case-top">
            <span className="window-title">journalctl -u {unit(project)}</span>
            <button className="close-button" onClick={close} aria-label="Close case study">q to quit</button>
          </div>
          <p className="case-label">{project.label} · <Status project={project} /></p>
          <h2 id="case-title">{project.title}</h2>
          <div className="case-visual"><Preview project={project} eager /></div>
          <ProjectNotes project={project} />
          <a className="text-link case-permalink" href={`/work/${project.id}/`}>Open full project page <Arrow /></a>
        </div>
      )}
    </dialog>
  );
}
function ProjectRow({ project, open }: { project: Project; open: (project: Project) => void }) {
  return (
    <article id={`project-${project.id}`} className={`project project-${project.id}${project.live ? "" : " is-source-only"}`}>
      <header className="unit-line">
        <span className="unit-name" aria-hidden="true">{unit(project)}</span>
        <Status project={project} />
      </header>
      <div className="project-heading">
        <h3>{project.title}</h3>
        <p>{project.label}</p>
      </div>
      <button className="project-visual" onClick={() => open(project)} aria-label={`Read project notes for ${project.title}`}>
        <Preview project={project} eager={project.id === "codeswitch"} />
      </button>
      <div className="project-copy">
        <p className="project-summary">{project.summary}</p>
        <ul className="stack" aria-label="Technology stack">
          {project.stack.map((tech) => <li key={tech}>{tech}</li>)}
        </ul>
        <div className="project-links">
          <a href={`/work/${project.id}/`} onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            open(project);
          }}>
            Behind the build
          </a>
          {project.live && <a href={project.live} target="_blank" rel="noreferrer">Live site <Arrow /></a>}
          <a href={project.repo} target="_blank" rel="noreferrer">Source <Arrow /></a>
        </div>
      </div>
    </article>
  );
}
const boot = [
  "Reached target Coffee.",
  "Started API server (node, express, django).",
  "Mounted /home/tousif/projects.",
  "Started tousif.service.",
];

function useKeyboardMode() {
  useEffect(() => {
    const root = document.documentElement;
    const keyboard = () => root.classList.add("keyboard-navigation");
    const pointer = () => root.classList.remove("keyboard-navigation");
    addEventListener("keydown", keyboard);
    addEventListener("pointerdown", pointer, { passive: true });
    return () => {
      removeEventListener("keydown", keyboard);
      removeEventListener("pointerdown", pointer);
    };
  }, []);
}

function Header({ active }: { active?: string }) {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="Tousif Rahman Anto home">
        <span className="brand-user">tousif</span><span aria-hidden="true">@dhaka:~$</span>
      </a>
      {active !== undefined ? (
        <nav aria-label="Main navigation">
          {[["work", "Work"], ["log", "Log"], ["about", "About"], ["skills", "Skills"], ["credentials", "Credentials"], ["contact", "Contact"]].map(([id, label]) => (
            <a key={id} href={`#${id}`} className={active === id ? "current" : ""} aria-current={active === id ? "location" : undefined}>{label}</a>
          ))}
        </nav>
      ) : (
        <nav aria-label="Main navigation"><a href="/#work">All work</a><a href="/#contact">Contact</a></nav>
      )}
      <a className="header-resume" href={resume} target="_blank" rel="noreferrer">Résumé <Arrow /></a>
      <ThemeToggle />
    </header>
  );
}

function HomePage() {
  useKeyboardMode();
  const [filter, setFilter] = useState("All work");
  const [selected, setSelected] = useState<Project | null>(null);
  const [caseOpen, setCaseOpen] = useState(false);
  const thumbnail = (project: Project) =>
    document.querySelector<HTMLElement>(`#project-${project.id} .project-visual`);
  const caseVisual = () => document.querySelector<HTMLElement>(".case-visual");
  const openProject = (project: Project) => {
    const from = thumbnail(project);
    morph(from && inView(from) ? from : null, caseVisual, () => {
      setSelected(project);
      setCaseOpen(true);
    });
  };
  const closeProject = () => {
    const to = selected && thumbnail(selected);
    const atTop = (document.querySelector(".case-dialog")?.scrollTop ?? 0) < 120;
    morph(to && atTop && inView(to) ? caseVisual() : null, () => to, () => setCaseOpen(false), true);
  };
  const [active, setActive] = useState("home");
  const [copyStatus, setCopyStatus] = useState("");
  const copied = copyStatus === "Email copied.";
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const findTarget = (hash: string) => {
      try {
        return document.getElementById(decodeURIComponent(hash.slice(1)));
      } catch {
        return null;
      }
    };
    const scrollToTarget = (target: HTMLElement) => {
      target.scrollIntoView({ block: "start" });
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
        target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true });
      }
      target.focus({ preventScroll: true });
    };
    const navigate = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !url.hash) return;
      const target = findTarget(url.hash);
      if (!target) return;
      event.preventDefault();
      scrollToTarget(target);
    };
    const initialTarget = findTarget(location.hash);
    const frame = initialTarget
      ? requestAnimationFrame(() => {
          scrollToTarget(initialTarget);
          history.replaceState(history.state, "", location.pathname + location.search);
        })
      : undefined;
    document.addEventListener("click", navigate);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      document.removeEventListener("click", navigate);
    };
  }, []);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-15% 0px -60% 0px" },
    );
    document.querySelectorAll("main section[id]").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopyStatus("Email copied.");
    } catch {
      setCopyStatus("Select the email to copy it manually.");
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopyStatus(""), 4500);
  };
  const visible = projects.filter((project) => filter === "All work" || project.category === filter);
  const running = projects.filter((project) => project.live).length;
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <Header active={active} />
      <main id="main" className="paper">
        <section id="home" className="status" aria-labelledby="home-title">
          <ol className="boot" aria-hidden="true">
            {boot.map((line, index) => <li key={line} style={{ "--i": index } as React.CSSProperties}><span className="ok">  OK  </span> {line}</li>)}
          </ol>
          <Cmd>systemctl status tousif.service</Cmd>
          <div className="status-grid">
            <figure className="portrait">
              <img src="/images/portrait.jpg" alt="Tousif Rahman Anto in Dhaka" width="750" height="1000" fetchPriority="high" />
              <figcaption aria-hidden="true">portrait.jpg · 750×1000</figcaption>
            </figure>
            <div className="status-body">
              <p className="unit-title"><span className="dot is-live" aria-hidden="true" /> tousif.service</p>
              <h1 id="home-title">Tousif Rahman Anto.</h1>
              <dl className="status-table">
                <dt>Loaded</dt>
                <dd>Backend & full-stack developer. BRAC University CSE graduate. Based in Dhaka.</dd>
                <dt>Active</dt>
                <dd><span className="state is-running">active (running)</span> Open to internships and entry-level engineering roles.</dd>
                <dt>Does</dt>
                <dd>I build APIs and web applications with Node.js, TypeScript, Express and Django REST Framework.</dd>
                <dt>Tasks</dt>
                <dd>{projects.length} projects ({running} running, {projects.length - running} source only)</dd>
                <dt>Docs</dt>
                <dd><a className="primary-link" href={resume} target="_blank" rel="noreferrer">Read my résumé <Arrow /></a></dd>
              </dl>
              <pre className="cgroup" aria-label="Main stack"><span className="dim">CGroup: /backend.slice/tousif.service</span>{"\n"}
{"        ├─ node + express\n        ├─ django-rest-framework\n        ├─ typescript\n        └─ mongodb · postgresql · supabase"}</pre>
            </div>
          </div>
        </section>

        <section id="work" className="work section-shell" aria-labelledby="work-title">
          <Cmd>systemctl list-units --type=project --all</Cmd>
          <h2 id="work-title">Software I’ve built.</h2>
          <p className="section-intro">Explore the interfaces and the engineering behind them.</p>
          <div className="work-toolbar">
            <div className="filters" role="group" aria-label="Filter projects">
              {["All work", "Web Apps", "AI & Tools", "Mobile"].map((name) => (
                <button key={name} onClick={() => setFilter(name)} aria-pressed={filter === name} className={filter === name ? "active" : ""}>
                  {name}{name === "All work" && <span className="count">{projects.length}</span>}
                </button>
              ))}
            </div>
            <span className="work-count" aria-live="polite">{visible.length} {visible.length === 1 ? "unit" : "units"} listed</span>
          </div>
          <div className="project-list" key={filter}>
            {visible.map((project) => <ProjectRow key={project.id} project={project} open={openProject} />)}
          </div>
          <a className="all-source" href={github} target="_blank" rel="noreferrer">
            <span>Explore all my repositories on GitHub.</span><Arrow />
          </a>

          <div id="research" className="research">
            <Cmd>cat ~/thesis/README.md</Cmd>
            <p className="case-label">My final-year research · 2025 to 2026</p>
            <h3>Building a chatbot that checks its own replies.</h3>
            <p>My thesis focused on an emotional-support chatbot that runs locally. I led a team of five. We brought model adaptation, response checks and conversation memory together in one system for non-clinical use.</p>
            <p>I built four checks for empathy consistency, response drift, support quality and support consistency. Before sending a reply, the system uses those checks to decide whether to try again or return a fallback response. Correction stays within set limits.</p>
            <p>I prepared the conversation data and brought in Mistral, Qwen, DeepSeek and Llama for comparison. Using 4-bit QLoRA, we adapted 7B–8B models on a consumer GPU with 12 GB of memory.</p>
            <p>I also built the Gradio interface and added user ratings, identifier redaction and optional conversation memory in MongoDB. Accepted conversations helped shape later prompts and summaries. The model’s weights stayed fixed while people chatted with it.</p>
            <p className="flags"><span>--checks=4</span> <span className="dim">checks before a reply is sent</span><br /><span>--vram=12GB</span> <span className="dim">GPU memory used to adapt the models</span></p>
            <p className="requires"><span aria-hidden="true">Requires=</span>Python QLoRA Mistral Gradio MongoDB</p>
            <a className="text-link" href={resume} target="_blank" rel="noreferrer">Read about my thesis <Arrow /></a>
          </div>

          <div className="additional-work" aria-labelledby="educore-title">
            <p className="unit-line"><span className="unit-name" aria-hidden="true">educore.service</span><span className="state is-inactive"><span className="dot" aria-hidden="true" />no public link</span></p>
            <h3 id="educore-title">EduCore: a learning platform.</h3>
            <p>I built EduCore with Next.js and Strapi. The platform supports four user roles, course enrollment, saved progress and auto-graded quizzes. I also built its content workflows and role management features and added platform statistics.</p>
            <p className="requires"><span aria-hidden="true">Requires=</span>Next.js TypeScript Strapi REST-APIs RBAC</p>
          </div>
        </section>

        <GitLog />

        <section id="about" className="about section-shell" aria-labelledby="about-title">
          <Cmd>cat about.md</Cmd>
          <h2 id="about-title">How I got here.</h2>
          <div className="about-copy">
            <p className="about-lead">I’ve worked in classrooms as well as esports and research.</p>
            <p>At BRAC University, I studied Computer Science & Engineering and built web and mobile applications. For my final-year thesis, I led a team of five building an emotional-support chatbot that runs locally, checks its replies and remembers conversations.</p>
            <p>I also taught Python at Dreamers Academy and developed a curriculum for Lua and Roblox Studio. At AFK Productions, I worked on tournament software for a production team. Teaching and esports showed me different ways people use software and what they need it to do.</p>
            <a className="text-link" href={resume} target="_blank" rel="noreferrer">Read my résumé <Arrow /></a>
          </div>
          <div className="experience">
            <Cmd>git log --graph --format="%ad %s" career</Cmd>
            <h3>Experience & education</h3>
            <ol className="experience-list">
              {[
                ["2026 · Completed", "Global Admissions Committee Member", "Millennium Campus Network", "Reviewed 40 applications during the 2026 admissions cycle."],
                ["2025 to 2026", "Research Project Lead", "Local emotional-support conversational AI", "Led a team of five building a local emotional-support chatbot with response checks and conversation memory."],
                ["2024 to 2026", "Coding Instructor & Curriculum Developer", "Dreamers Academy", "Taught Python and developed a Lua / Roblox Studio curriculum."],
                ["Class of 2025 · Completed", "Millennium Fellow", "UNAI & Millennium Campus Network", "Project SAFE with RICH Club Bangladesh."],
                ["Project work", "Full-Stack Developer", "AFK Productions", "Built tournament management software for a production team of 25+ members. It reduced what we pay people to run tournament operations by 30%."],
                ["September 2026 · Graduated", "BSc, Computer Science & Engineering", "BRAC University", "Coursework: data structures and algorithms, object-oriented programming, databases, operating systems and software engineering."],
              ].map(([date, title, org, description]) => (
                <li className="experience-row" key={title}>
                  <span className="experience-date">{date}</span>
                  <h4>{title}</h4>
                  <p className="experience-org">{org}</p>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Skills onProjectLink={() => setFilter("All work")} />

        <section id="credentials" className="credentials section-shell" aria-labelledby="credentials-title">
          <Cmd>ls -l ~/credentials</Cmd>
          <h2 id="credentials-title">Skills & service.</h2>
          <p className="section-intro">Certifications alongside my Millennium Fellowship and admissions committee work. Each document is available to read below.</p>
          <div className="credential-list">
            {credentials.map((credential) => (
              <article className="credential" key={credential.href}>
                <a className="credential-image" href={credential.href} target="_blank" rel="noreferrer"
                  aria-label={`Open the ${credential.type.toLowerCase()} for ${credential.title}`}>
                  <img src={`/images/${credential.image}`} alt={`${credential.type} for Tousif Rahman Anto`} width="1200"
                    height={credential.image === "recommendation.jpg" ? 1553 : 750} loading="lazy" />
                </a>
                <div className="credential-copy">
                  <p className="perm" aria-hidden="true">-r--r--r--  1 tousif  {credential.date}</p>
                  <h3>{credential.title}</h3>
                  <p className="credential-type">{credential.type} · {credential.issuer}</p>
                  <p>{credential.description}</p>
                  <a className="text-link" href={credential.href} target="_blank" rel="noreferrer">Read the document <Arrow /></a>
                  {credential.profile && (
                    <a className="text-link" href={credential.profile} target="_blank" rel="noreferrer">Tousif Rahman Anto’s fellowship profile <Arrow /></a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="contact" className="contact section-shell" aria-labelledby="contact-title">
          <Cmd>sudo hire-me</Cmd>
          <p className="sudo" aria-hidden="true">[sudo] password for recruiter: ******** <span className="ok-text">Access granted.</span></p>
          <h2 id="contact-title">Let’s build something useful.</h2>
          <p>I’m looking for an internship or entry-level engineering role. If my work fits your team or project, send me an email.</p>
          <div className="email-row">
            <a href={`mailto:${email}`}>{email}</a>
            <button className={`copy-email${copied ? " is-copied" : ""}`} onClick={copy}
              aria-label={copied ? "Email copied. Copy again" : "Copy email address"} type="button">
              <span aria-hidden="true">{copied ? "copied" : "copy"}</span>
            </button>
          </div>
          <p className="copy-status" role="status"><span className={copied ? "sr-only" : undefined}>{copyStatus}</span></p>
          <div className="socials">
            <a href={github} target="_blank" rel="noreferrer">GitHub <Arrow /></a>
            <a href={linkedin} target="_blank" rel="noreferrer">LinkedIn <Arrow /></a>
            {xProfile && <a href={xProfile} target="_blank" rel="noreferrer">X / Twitter <Arrow /></a>}
            <a href={resume} target="_blank" rel="noreferrer">Résumé <Arrow /></a>
          </div>
          <Terminal />
        </section>
        <footer className="footer section-shell">
          <span>© {new Date().getFullYear()} Tousif Rahman Anto</span>
          <Clock />
          <a href="#home">Back to top</a>
        </footer>
      </main>
      <CaseStudy project={selected} open={caseOpen} close={closeProject} />
    </>
  );
}

export default function App({ path = "/" }: { path?: string }) {
  path = path.replace(/\/index\.html$/, "/");
  if (path === "/") return <HomePage />;
  const project = projects.find((item) => path.replace(/\/$/, "") === `/work/${item.id}`);
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header />
    <main id="main" className="paper project-page case-content">
      <nav className="case-top" aria-label="Breadcrumb"><a href="/">~</a><span aria-hidden="true">/</span><span>{project ? `work/${project.id}` : "404"}</span></nav>
      {project ? <>
        <Cmd>{`journalctl -u ${unit(project)}`}</Cmd>
        <p className="case-label">{project.label} · <Status project={project} /></p>
        <h1>{project.title}</h1>
        <div className="case-visual"><Preview project={project} eager /></div>
        <ProjectNotes project={project} />
      </> : <>
        <Cmd>cd ./this-page</Cmd>
        <p className="err">bash: cd: this-page: No such file or directory</p>
        <h1>This page doesn’t exist.</h1>
        <p className="case-intro">You can find my projects and contact details on the homepage.</p>
      </>}
      <a className="text-link case-permalink" href="/#work">Explore all projects <Arrow /></a>
    </main>
    <footer className="project-page-footer"><span>Built by Tousif Rahman Anto · Dhaka, Bangladesh</span><a href={`mailto:${email}`}>Get in touch <Arrow /></a></footer>
  </>;
}
