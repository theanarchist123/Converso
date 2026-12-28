import type { Metadata } from "next";
import { PricingTable } from "@clerk/nextjs";

export const metadata: Metadata = { title: "Plans" };

const Subscription = () => {
    return (
        <main className="page max-w-5xl">
            <h1 className="page-title mb-10">Plans</h1>
            <PricingTable />
        </main>
    )
}
export default Subscription
