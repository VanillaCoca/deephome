import { Suspense } from "react";
import type { Metadata } from "next";
import { Page } from "@/components/pages/Page";
import { SavedList } from "@/components/pages/SavedList";

export const metadata: Metadata = { title: "Saved homes" };
export default function SavedPage() { return <Page><Suspense><SavedList/></Suspense></Page>; }
