"use client";
/** Signing in is a dialog over the page somebody is on, so nothing they were doing is lost. The dialog is BoardUI's modal. */
import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";
import { Heading } from "react-aria-components";
import { RiCheckLine, RiEyeLine, RiEyeOffLine, RiFileCopyLine, RiKey2Line } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { CloseButton } from "@/components/base/buttons/close-button";
import { Modal } from "@/components/base/modal/modal";
import { Textarea } from "@/components/base/textarea/textarea";
import { useText } from "@/components/preferences/Language";
import { safePropertyId, signInUrl, signInViews, type SignInView } from "@/lib/account-navigation";
import { credentialsFromPrivateKey, isPrivateAccount } from "@/lib/private-account";
import { saveHome, SAVED } from "@/lib/saved-homes";
import { createClient } from "@/lib/supabase/client";
import { rich } from "@/src/messages/rich";
import { Entry, inline, Problem, Wide } from "./parts";

interface Request { view?: SignInView; save?: string }
const Context = createContext<{ ask: (request?: Request) => void } | null>(null);
export function useSignIn() {
  const context = use(Context); if (!context) throw new Error("useSignIn needs a SignInProvider");
  return context;
}

export function SignInProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request>({}), [open, setOpen] = useState(false), [locked, setLocked] = useState(false), t = useText().auth;
  const ask = useCallback((next: Request = {}) => { setRequest(next); setLocked(false); setOpen(true); }, []);
  // An e-mail link or an old address asks for the dialog. The question leaves the address, so a reload does not ask again.
  useEffect(() => {
    const url = new URL(location.href), view = url.searchParams.get("signin") as SignInView | null; if (!view) return;
    const save = safePropertyId(url.searchParams.get("save")) ?? undefined;
    url.searchParams.delete("signin"); url.searchParams.delete("save"); history.replaceState(history.state, "", url);
    if (signInViews.includes(view)) ask({ view, save });
  }, [ask]);
  return <Context value={useMemo(() => ({ ask }), [ask])}>{children}
    <Modal isOpen={open} onOpenChange={setOpen} isDismissable={!locked} isKeyboardDismissDisabled={locked} size="sm" className="gap-0 p-0">
      {({ close }) => <><Card {...request} close={close} lock={setLocked}/>{!locked && <CloseButton size="md" aria-label={t.close} onClick={close} className="absolute end-3 top-3"/>}</>}
    </Modal>
  </Context>;
}

type View = Exclude<SignInView, "failed"> | "reset";
type Problems = keyof ReturnType<typeof useText>["auth"]["problems"];
function Card({ view: first = "in", save, close, lock }: Request & { close: () => void; lock: (on: boolean) => void }) {
  const text = useText(), t = text.auth, [client] = useState(createClient);
  const [view, setView] = useState<View>(first === "failed" ? "in" : first), [email, setEmail] = useState(""), [password, setPassword] = useState(""), [seen, setSeen] = useState(false), [key, setKey] = useState(""), [issued, setIssued] = useState("");
  const [busy, setBusy] = useState(false), [sent, setSent] = useState(false), [resent, setResent] = useState(false), [copied, setCopied] = useState(false), [problem, setProblem] = useState<Problems | null>(first === "failed" ? "link" : null);
  /** For a reset link: whether it still works, and who it is for. */
  const [link, setLink] = useState<"checking" | "valid" | "expired" | "key" | "done">("checking");
  useEffect(() => {
    if (view !== "password") return; if (!client) { setLink("expired"); return; }
    let here = true; client.auth.getUser().then(({ data }) => { if (here) setLink(!data.user ? "expired" : isPrivateAccount(data.user.email) ? "key" : "valid"); }, () => { if (here) setLink("expired"); });
    return () => { here = false; };
  }, [client, view]);
  const turn = (next: View) => { setView(next); setSent(false); setResent(false); setProblem(null); setPassword(""); setSeen(false); setKey(""); };

  /** Runs one request to the account service and turns whatever went wrong into a sentence. */
  async function run(work: () => Promise<Problems | void | undefined>, otherwise: Problems = "unreachable") {
    if (busy) return; if (!client) { setProblem("unavailable"); return; }
    setBusy(true); setProblem(null);
    try { setProblem((await work()) || null); } catch (error) { const code = (error as { code?: string }).code ?? ""; setProblem(code in t.problems ? code as Problems : otherwise); } finally { setBusy(false); }
  }
  const back = (reset?: boolean) => { const url = new URL("/auth/callback", location.origin); url.searchParams.set("next", reset ? signInUrl("/", "password") : location.pathname + location.search + location.hash); if (save && !reset) url.searchParams.set("save", save); return url.toString(); };
  async function welcome(user: string): Promise<Problems | void> {
    if (save) try { await saveHome(client!, user, save); dispatchEvent(new CustomEvent(SAVED, { detail: save })); } catch { lock(false); return "notSaved"; }
    close();
  }
  const send = () => run(async () => {
    const address = email.trim();
    if (view === "reset") { const { error } = await client!.auth.resetPasswordForEmail(address, { redirectTo: back(true) }); if (error) throw error; setSent(true); return; }
    const { data, error } = view === "up" ? await client!.auth.signUp({ email: address, password, options: { emailRedirectTo: back() } }) : await client!.auth.signInWithPassword({ email: address, password });
    if (error) throw error; if (!data.session) { setSent(true); return; }
    return welcome(data.session.user.id);
  });
  const again = () => run(async () => {
    const { error } = view === "reset" ? await client!.auth.resetPasswordForEmail(email.trim(), { redirectTo: back(true) }) : await client!.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: back() } });
    if (error) throw error; setResent(true);
  }, "resend");
  const issue = () => run(async () => {
    const { data, error } = await client!.functions.invoke("private-signup", { body: {} });
    if (error || typeof data?.key !== "string" || !/^dh1_[A-Za-z0-9_-]{43}$/.test(data.key)) return error?.context?.status === 429 ? "keyMany" : "keyNone";
    setIssued(data.key); lock(true); // nobody can replace a lost key, so the dialog stays until they say it is kept
  });
  const enter = () => run(async () => {
    let credentials; try { credentials = await credentialsFromPrivateKey(issued || key); } catch { return "keyRefused"; }
    const { data, error } = await client!.auth.signInWithPassword(credentials);
    if (error || !data.session) return error?.status === 429 ? "over_request_rate_limit" : "keyRefused";
    return welcome(data.session.user.id);
  });
  const change = () => run(async () => { const { error } = await client!.auth.updateUser({ password }); if (error) throw error; setPassword(""); setLink("done"); }, "newFailed");
  const copy = async () => { try { await navigator.clipboard.writeText(issued); setCopied(true); } catch { setProblem("copy"); } };

  const b = { b: (inside: string) => <strong className="text-body-medium break-all text-text-primary">{inside}</strong> };
  const title = view === "password" ? link === "done" ? t.newDone : t.newPassword : sent ? t.sent : issued ? t.keySave : { in: t.in, up: t.up, reset: t.reset, key: t.keyIn, newKey: t.keyNew }[view];
  const why = view === "password" ? { checking: t.newChecking, valid: undefined, expired: t.newExpired, key: t.newKeyAccount, done: t.newDoneWhy }[link] : sent ? rich(view === "reset" ? t.sentReset(email) : t.sentUp(email), b) : issued ? t.keySaveWhy
    : view === "reset" ? t.whyReset : view === "key" ? t.keyInWhy : view === "newKey" ? t.keyNewWhy : save ? t.whySave : t.why;
  const warning = problem && <Problem>{t.problems[problem]}</Problem>, form = (act: () => void) => (event: FormEvent) => { event.preventDefault(); act(); }, step = `${view}${sent}${Boolean(issued)}${link}`;
  const secret = (fresh: boolean) => <Entry id="account-password" key={fresh ? "new" : "current"} label={view === "password" ? t.newLabel : t.password} type={seen ? "text" : "password"} minLength={fresh ? 10 : 1} maxLength={512} autoComplete={fresh ? "new-password" : "current-password"} value={password} onChange={setPassword}
    hint={fresh ? t.passwordHint : undefined} error={fresh ? t.passwordHint : t.passwordWrong} trailing={<Button variant="ghost" size="small" iconOnly leadingIcon={seen ? RiEyeOffLine : RiEyeLine} aria-label={seen ? t.hide : t.show} aria-pressed={seen} className="-me-1 bg-transparent text-text-secondary" onClick={() => setSeen(on => !on)}/>}/>;

  return <Grow><div key={step} className="condense flex flex-col p-6 sm:p-7">
    <div aria-live="polite" className="pe-9"><Heading slot="title" className="text-title-1-medium tracking-tight text-balance text-text-primary">{title}</Heading>{why && <p className="mt-1.5 text-body-regular text-pretty text-text-secondary">{why}</p>}</div>
    <div className="mt-6 flex flex-col gap-4 empty:hidden">
      {view === "password" ? link === "valid" ? <form onSubmit={form(change)} className="flex flex-col gap-4">{secret(true)}{warning}<Wide type="submit" disabled={busy}>{busy ? t.newSaving : t.newSave}</Wide></form>
          : link === "expired" ? <Wide onClick={() => turn("reset")}>{t.sendReset}</Wide> : link !== "checking" && <Wide onClick={() => { close(); location.assign("/saved"); }}>{t.seeSaved}</Wide>
        : view === "newKey" && !issued ? <>{warning}<Wide onClick={issue} disabled={busy}>{busy ? t.keyMaking : t.keyMake}</Wide></>
        : view === "key" || view === "newKey" ? <form onSubmit={form(enter)} className="flex flex-col gap-4">
          {issued ? <div className="flex flex-col items-start gap-2"><Textarea id="private-key" label={t.keyYours} isReadOnly spellCheck="false" rows={2} resize="none" inputClassName="break-all tabular-nums" value={issued} onFocus={event => event.currentTarget.select()}/>
              <Button variant="secondary" size="small" className="rounded-full" leadingIcon={copied ? RiCheckLine : RiFileCopyLine} onClick={copy}><span aria-live="polite">{copied ? t.keyCopied : t.keyCopy}</span></Button></div>
            : <Entry id="private-key" label={t.keyLabel} type="password" autoFocus autoComplete="current-password" spellCheck="false" maxLength={96} value={key} onChange={setKey} placeholder="dh1_…" error={t.keyWrong}/>}
          {warning}<Wide type="submit" disabled={busy}>{busy ? t.keyEntering : issued ? t.keySaved : t.keyEnter}</Wide></form>
        : sent ? <>{warning}{resent ? <p role="status" className="text-body-regular text-text-secondary">{t.resent}</p> : <Wide variant="secondary" disabled={busy} onClick={again}>{busy ? t.sending : t.again}</Wide>}</>
        : <form onSubmit={form(send)} className="flex flex-col gap-4">
          <Entry id="account-email" label={t.email} type="email" autoFocus maxLength={254} autoComplete="username" value={email} onChange={setEmail} error={t.emailWrong}/>
          {view !== "reset" && secret(view === "up")}
          {view === "in" && <button type="button" className={inline + " -mt-1 self-end"} disabled={busy} onClick={() => turn("reset")}>{t.forgot}</button>}
          {warning}<Wide type="submit" disabled={busy}>{busy ? t.wait : view === "reset" ? t.sendReset : view === "up" ? t.create : t.signIn}</Wide></form>}
      {(view === "in" || view === "up") && !sent && <Wide variant="secondary" leadingIcon={RiKey2Line} className="-mt-1.5" onClick={() => turn(view === "up" ? "newKey" : "key")}>{view === "up" ? t.keyUp : t.key}</Wide>}
    </div>
    {view !== "password" && !issued && <p className="mt-6 text-center text-body-regular text-text-secondary">{view === "key" || view === "newKey" ? <button type="button" className={inline} onClick={() => turn(view === "newKey" ? "key" : "newKey")}>{view === "newKey" ? t.keyHave : t.keyNew}</button> : <>{sent || view === "reset" ? t.ready : view === "up" ? t.have : t.isNew}{" "}<button type="button" className={inline} disabled={busy} onClick={() => turn(sent || view !== "in" ? "in" : "up")}>{sent || view !== "in" ? t.signIn : t.toUp}</button></>}
      {(view === "key" || view === "newKey") && <span className="mt-2 block"><button type="button" className={inline} onClick={() => turn(view === "newKey" ? "up" : "in")}>{t.useEmail}</button></span>}</p>}
  </div></Grow>;
}

/** The dialog takes the height of the next step instead of jumping to it. */
function Grow({ children }: { children: ReactNode }) {
  const inside = useRef<HTMLDivElement>(null), [height, setHeight] = useState<number>();
  useLayoutEffect(() => { const seen = new ResizeObserver(() => setHeight(inside.current?.offsetHeight)); seen.observe(inside.current!); return () => seen.disconnect(); }, []);
  return <MotionConfig reducedMotion="user"><motion.div className="min-h-0 overflow-y-auto overscroll-contain" initial={false} animate={{ height: height ?? "auto" }} transition={{ duration: height ? .28 : 0, ease: [.32, .72, 0, 1] }}><div ref={inside}>{children}</div></motion.div></MotionConfig>;
}
