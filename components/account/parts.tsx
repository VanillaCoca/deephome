"use client";
// The fields come from BoardUI's input and textarea (free, MIT, https://boardui.com).
import type { ReactNode } from "react";
import { FieldError } from "react-aria-components";
import { Button, type ButtonProps } from "@/components/base/buttons/button";
import { HintText, hintTextClassName } from "@/components/base/input/hint-text";
import { InputBase, TextField, type TextFieldProps } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import { cx } from "@/utils/cx";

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
