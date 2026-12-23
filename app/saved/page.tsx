import { Suspense } from "react";
import type { Metadata } from "next";
import { Page } from "@/components/pages/Page";
import { SavedList } from "@/components/pages/SavedList";
import { pageLang } from "@/lib/language";
import { messages } from "@/src/messages";

export const generateMetadata = async (): Promise<Metadata> => ({ title: messages[await pageLang()].saved.title });
export default function SavedPage() { return <Page><Suspense><SavedList/></Suspense></Page>; }
