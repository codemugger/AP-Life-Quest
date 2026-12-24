// The evolution scene: the screen darkens, the old form glows and flickers into the new one, light
// bursts out, and the new form steps forward. Tap to skip ahead. (With "reduce motion" on, it goes
// straight to the new form.)
import { useEffect, useRef, useState } from "react";
import { formName } from "../../shared/levels";
import { t, tx } from "../i18n";
import { sfx } from "../sound";
import { Pet, type PetLook } from "../sprites";

export interface EvolutionShow {
  from: number;
  to: number;
  look: PetLook;
  pet: string;
}

type Step = "dark" | "charge" | "flash" | "new";
const NEXT: Record<string, [Step, number]> = { dark: ["charge", 1000], charge: ["flash", 2500], flash: ["new", 420] };

export function Evolution({ from, to, look, pet, onClose }: EvolutionShow & { onClose: () => void }) {
  const [step, setStep] = useState<Step>(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "new" : "dark"));
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (step === "charge") sfx.evolve();
    if (step === "new") {
      sfx.reveal();
      done.current?.focus();
    }
    const n = NEXT[step];
    if (!n) return;
    const timer = setTimeout(() => setStep(n[0]), n[1]);
    return () => clearTimeout(timer);
  }, [step]);
  const bare = { ...look, hat: null, face: null, wear: null };
  const name = formName(look.species ?? "cat", to);
  const form = <b>{t(name)}</b>;
  return (
    <div className={`evolution at-${step}`} role="dialog" aria-modal="true" aria-label={t("Evolution")} onClick={() => step !== "new" && setStep("new")}>
      <div className="ev-rays" aria-hidden="true" />
      <div className="ev-stars" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, top: `${(i * 53 + 7) % 88}%`, animationDelay: `${(i % 7) * 0.3}s` }} />
        ))}
      </div>
      <div className="ev-pet">
        {step === "new" ? (
          <Pet stage={to} mood="happy" {...look} scale={8} maxH={210} maxW={250} className="pet-sprite" />
        ) : (
          <>
            <span className="ev-old">
              <Pet stage={from} mood="content" {...(step === "dark" ? look : bare)} scale={8} maxH={210} maxW={250} />
            </span>
            {step !== "dark" && (
              <span className="ev-next">
                <Pet stage={to} mood="content" {...bare} scale={8} maxH={210} maxW={250} />
              </span>
            )}
          </>
        )}
      </div>
      <div className="ev-flash" aria-hidden="true" />
      <div className="ev-text" aria-live="polite">
        {step === "new" ? (
          <>
            <h2>{from === 0 ? tx("{pet} hatched into {form}!", { pet, form }) : tx("{pet} evolved into {form}!", { pet, form })}</h2>
            <button ref={done} className="btn primary" onClick={onClose}>
              {t("Hello, you!")}
            </button>
          </>
        ) : (
          <p>{from === 0 ? t("The egg is moving…") : t("What? {pet} is glowing…", { pet })}</p>
        )}
      </div>
    </div>
  );
}
