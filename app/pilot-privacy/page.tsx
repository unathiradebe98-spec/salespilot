import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pilot terms and privacy | SalesPilot by Narwhal" };
export default function PilotPrivacy() {
  return <main className="auth-panel" style={{padding:"24px 16px",alignItems:"flex-start"}}>
    <article className="auth-card" style={{maxWidth:680,width:"100%",margin:"0 auto",overflowWrap:"anywhere"}}>
      <div className="eyebrow">SALESPILOT BY NARWHAL</div>
      <h1>Pilot terms and privacy</h1>
      <p className="readonly-note"><strong>Private testing only · 18 December 2026</strong><br/>These are interim pilot rules and a draft privacy notice, not final commercial terms.</p>
      <h2>What you can use the pilot for</h2>
      <p>Explore features, create fictional contacts, practise recording sales and test team workflows. Do not enter real customer contact details, employer customer lists, confidential records, identity documents or payment information. No real promotional outreach, payments or hiring decisions are authorised in this pilot.</p>
      <h2>Your first 10 minutes</h2>
      <p>Sign in with your existing, confirmed account. If confirmation is pending, check your email and spam folder. If you cannot sign in, ask the pilot organiser for help; do not share your password.</p>
      <ol style={{paddingLeft:22,lineHeight:1.65}}>
        <li>On Home, set a daily visit goal and explore the progress card. Use Install if your browser offers it.</li>
        <li>Open Products and, as workspace owner or manager, add a sample curtain at R2,000 with a fictional SKU.</li>
        <li>Choose Add Customer. Use a fictional name, such as Test Shopper, and test-shopper@example.test. Confirm the test explanation.</li>
        <li>Use Log visit or Activity to record a visit or fictional sale. Use Set follow-up or Task to schedule an internal reminder.</li>
        <li>Try a one-time product request and, as owner or manager, edit the sample offer price. Explore Wishlist readiness without contacting anyone.</li>
        <li>Open Performance and Profile to explore levels, optional nickname ranking and Data Saver.</li>
      </ol>
      <p>If sign-in is unavailable, <Link href="/preview/index.html#home">explore the mobile sample</Link> without an account. Sample data does not become your workspace data. Do not send messages or enter real customer or employer records while testing.</p>
      <h2>What information is handled</h2>
      <p>To operate the account, SalesPilot uses your sign-in email, profile name, workspace membership and activity; Supabase provides authentication and database hosting, and Vercel hosts the app. Workspace members may see shared fictional contact records, tasks and sales information according to their permissions. Device-local preferences, including Data Saver and quote settings, help display the app; they do not contain customer records.</p>
      <h2>Global leaderboard and other features</h2>
      <p>The leaderboard is opt-in and displays usernames and aggregate sales scores, not real names, phone numbers or email addresses. Choose a nickname that does not identify you. Academy and Talent are sample experiences; commercial subscriptions, automated messages, AI voice processing and recruiting are not active.</p>
      <h2>Acceptable use</h2>
      <p>Use only a workspace you have permission to access. Do not impersonate another person, manipulate scores, share credentials or attempt to access another workspace. Never use the app to spam or contact customers without a lawful basis and appropriate permission.</p>
      <h2>Privacy requests and security concerns</h2>
      <p>Ask the workspace owner or the person who invited you to arrange access, corrections, removal requests or a security concern. Do not use this pilot for sensitive or real customer records. A final operator identity, privacy contact, retention schedule and cross-border processing notice must be confirmed before commercial use.</p>
      <p>South African privacy information is available from the <a href="https://inforegulator.org.za/popia/" target="_blank" rel="noreferrer">Information Regulator</a>.</p>
      <p><Link href="/">Back to SalesPilot</Link></p>
    </article>
  </main>;
}
