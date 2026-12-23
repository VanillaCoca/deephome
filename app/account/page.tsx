import type { Metadata } from "next";
import { Account } from "@/components/pages/Account";
import { Page } from "@/components/pages/Page";
import { pageLang } from "@/lib/language";
import { messages } from "@/src/messages";

export const generateMetadata = async (): Promise<Metadata> => ({ title: messages[await pageLang()].account.title, robots: { index: false } });
export default function AccountPage() { return <Page><Account/></Page>; }
