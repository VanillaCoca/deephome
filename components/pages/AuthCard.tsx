"use client";
// The card and the fields come from BoardUI's auth-card, input and textarea (free, MIT, https://boardui.com). DeepHome has
// no providers, codes or "remember me", so those parts are left out.
import type { ReactNode } from "react";
import Link from "next/link";
import { FieldError } from "react-aria-components";
import { RiArrowLeftLine } from "@remixicon/react";
import { Button, type ButtonProps } from "@/components/base/buttons/button";
import { HintText, hintTextClassName } from "@/components/base/input/hint-text";
import { InputBase, TextField, type TextFieldProps } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { cx } from "@/utils/cx";
import { Page } from "./Page";

export function AuthCard({ title, description, back, children, foot }: { title: string; description?: ReactNode; back?: { href: string; label: string }; children?: ReactNode; foot?: ReactNode }) {
  return <Page className="flex flex-col items-center sm:pt-[8vh]"><div className="w-full max-w-[420px]">
    {back && <Link href={back.href} className="-ms-2 mb-3 inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-body-medium text-text-secondary outline-none transition-colors duration-150 hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"><RiArrowLeftLine aria-hidden className="size-[18px]"/>{back.label}</Link>}
    <section aria-labelledby="account-title" className="flex flex-col rounded-3xl border border-border-button-default bg-background-full p-6 shadow-xs sm:p-8">
      <div aria-live="polite" className="flex flex-col gap-1.5"><h1 id="account-title" className="text-title-1-medium tracking-tight text-text-primary">{title}</h1>{description && <p className="text-body-regular text-pretty text-text-secondary">{description}</p>}</div>
      {children && <div className="mt-6 flex flex-col gap-4">{children}</div>}
    </section>
    {foot && <p className="mt-6 text-center text-body-regular text-text-secondary">{foot}</p>}
  </div></Page>;
}

/** A labelled field without a name, so a form sent before the page is ready cannot put a password in the address. `error` is what to say when the browser finds the value wrong. */
export function Entry({ label, hint, error, placeholder, trailing, ...field }: Omit<TextFieldProps, "children"> & { label: string; hint?: string; error: string; placeholder?: string; trailing?: ReactNode }) {
  return <TextField {...field} isRequired fieldClassName="h-11 px-2.5" className="gap-1.5">{({ isInvalid }) => <>
    <Label>{label}</Label><InputBase placeholder={placeholder} trailingAddon={trailing}/>
    {isInvalid ? <FieldError className={hintTextClassName(true)}>{error}</FieldError> : hint && <HintText>{hint}</HintText>}
  </>}</TextField>;
}
export const Wide = ({ className, ...props }: Omit<ButtonProps, "iconOnly">) => <Button {...props} className={cx("h-11 w-full rounded-full", className)}/>;
export const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="text-body-regular text-pretty text-text-error-primary">{children}</p>;
/** An action or a link inside a sentence. */
export const inline = "cursor-pointer rounded-sm text-body-medium text-text-primary underline decoration-border-button-active underline-offset-3 outline-none transition-colors duration-150 hover:decoration-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:text-text-tertiary";
