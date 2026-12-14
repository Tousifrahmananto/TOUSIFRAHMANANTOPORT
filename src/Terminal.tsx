import { useRef, useState } from "react";
import { email, github, linkedin } from "./data";
import { toggleTheme } from "./theme";

const resume = "/documents/tousif-rahman-anto-resume.pdf";
type Line = { kind: "in" | "out" | "err"; text: string };

const help = [
  "Commands you can run here:",
  "  whoami          who is this guy",
  "  ls              list what's on this page",
  "  cat resume      open my résumé",
  "  open github     open my GitHub (also: linkedin)",
  "  email           print my email address",
  "  sudo hire-me    you know you want to",
  "  theme           flip between paper and terminal",
  "  clear           wipe the screen",
];

function run(input: string): Line[] | "clear" {
  const [command = "", ...rest] = input.trim().split(/\s+/);
  const arg = rest.join(" ");
  const out = (...text: string[]): Line[] => text.map((t) => ({ kind: "out", text: t }));
  const go = (href: string, label: string) => {
    window.open(href, "_blank", "noopener");
    return out(`Opening ${label} in a new tab...`);
  };
  switch (command.toLowerCase()) {
    case "": return [];
    case "help": case "man": case "?": return out(...help);
    case "whoami": return out("tousif: backend & full-stack developer, BRAC University CSE graduate, Dhaka.");
    case "ls": return out("work/  log/  about/  skills/  credentials/  contact/  resume.pdf");
    case "cd": {
      const target = document.getElementById(arg.replace(/[/~.]/g, "") || "home");
      if (!target) return [{ kind: "err", text: `bash: cd: ${arg}: No such file or directory` }];
      target.scrollIntoView({ behavior: "smooth" });
      return out(`Moved to /${arg.replace(/[/~.]/g, "")}`);
    }
    case "cat": case "less": case "open": case "xdg-open":
      if (/resume|cv/i.test(arg)) return go(resume, "résumé");
      if (/github/i.test(arg)) return go(github, "GitHub");
      if (/linkedin/i.test(arg)) return go(linkedin, "LinkedIn");
      return [{ kind: "err", text: `${command}: ${arg || "(nothing)"}: No such file or directory` }];
    case "email": case "mail": return out(email);
    case "sudo":
      if (/hire/i.test(arg)) return out("[sudo] password for recruiter: ********", "Access granted. Email me and we'll talk:", email);
      return [{ kind: "err", text: "recruiter is not in the sudoers file. This incident will be reported." }];
    case "rm": return [{ kind: "err", text: "Nice try. This portfolio is backed up on GitHub." }];
    case "vim": case "vi": case "nano": case "emacs": return out("Opening an editor would trap us both. Type :q to pretend you escaped.");
    case ":q": case ":wq": case "exit": case "logout": return out("logout: there is no escape from a well-written portfolio. Try 'sudo hire-me'.");
    case "coffee": case "brew": return out("Brewing... the service now runs at 140% capacity.");
    case "ping": return out("PONG. Usually replies to email within a day.");
    case "theme": toggleTheme(); return out("Theme flipped.");
    case "clear": return "clear";
    default: return [{ kind: "err", text: `${command}: command not found. Try 'help'.` }];
  }
}

export default function Terminal() {
  const [lines, setLines] = useState<Line[]>([{ kind: "out", text: "Type 'help' and press Enter. It's a real prompt, I promise." }]);
  const [value, setValue] = useState("");
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const screen = useRef<HTMLDivElement>(null);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = run(value);
    if (value.trim()) history.current.push(value);
    cursor.current = history.current.length;
    setLines((previous): Line[] => result === "clear" ? [] : [...previous, { kind: "in" as const, text: value }, ...result].slice(-40));
    setValue("");
    requestAnimationFrame(() => screen.current?.scrollTo({ top: screen.current.scrollHeight }));
  };
  return (
    <div className="shell">
      <div className="shell-screen" ref={screen} role="log" aria-live="polite" aria-label="Terminal output">
        {lines.map((line, index) => (
          <p key={index} className={`shell-${line.kind}`}>
            {line.kind === "in" && <span className="prompt" aria-hidden="true">guest@tousif:~$ </span>}
            {line.text}
          </p>
        ))}
      </div>
      <form className="shell-input" onSubmit={submit}>
        <label htmlFor="shell-command" className="prompt">guest@tousif:~$</label>
        <input
          id="shell-command"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            const list = history.current;
            cursor.current = Math.min(list.length, Math.max(0, cursor.current + (event.key === "ArrowUp" ? -1 : 1)));
            setValue(list[cursor.current] ?? "");
          }}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-describedby="shell-hint"
        />
        <span id="shell-hint" className="sr-only">Type a command such as help, then press Enter.</span>
      </form>
    </div>
  );
}
