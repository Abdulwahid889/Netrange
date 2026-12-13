import type { Metadata } from "next";
import { LearnHub } from "../../components/course/LearnHub";
import { SiteFooter, SiteNav } from "../../components/SiteNav";

export const metadata: Metadata = { title: "Learn · NetRange" };

export default function LearnPage() {
  return (
    <div className="site">
      <SiteNav />
      <LearnHub />
      <SiteFooter />
    </div>
  );
}
