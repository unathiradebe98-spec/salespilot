"use client";

import { MotionConfig } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import "./gemini-workspace.css";
import { WorkspaceDashboard } from "./components/WorkspaceDashboard";
import type {
  ActivityItem,
  AutomationRule,
  FollowUp,
  Lead,
  Product,
  Quote,
  UserProfile,
} from "./types/crm";

type Props = {
  profile: UserProfile;
  organizationId: string;
  userId: string;
  leads: Lead[];
  followUps: FollowUp[];
  activities: ActivityItem[];
  quotes: Quote[];
  products: Product[];
  automations: AutomationRule[];
};

export default function AuthenticatedWorkspace(props: Props) {
  const supabase = createClient();
  async function signOut() {
    await supabase.auth.signOut();
    window.location.assign("/");
  }
  return (
    <MotionConfig reducedMotion="user">
      <div id="salespilot-gemini-demo">
        <WorkspaceDashboard
          profile={props.profile}
          organizationId={props.organizationId}
          userId={props.userId}
          initialLeads={props.leads}
          initialFollowUps={props.followUps}
          initialActivities={props.activities}
          initialQuotes={props.quotes}
          initialProducts={props.products}
          initialAutomations={props.automations}
          onSignOut={signOut}
        />
      </div>
    </MotionConfig>
  );
}
