"use client";

import { MotionConfig } from "motion/react";
import { WorkspaceDashboard } from "./components/WorkspaceDashboard";
import {
  INITIAL_ACTIVITIES,
  INITIAL_AUTOMATIONS,
  INITIAL_FOLLOW_UPS,
  INITIAL_LEADS,
  INITIAL_PRODUCTS,
  INITIAL_QUOTES,
} from "./data/seed";
import type { UserProfile } from "./types/crm";
import "./salespilot-2.css";

const DEMO_PROFILE: UserProfile = {
  name: "Guest preview",
  email: "demo@salespilot.co.za",
  organizationName: "Northstar Hospitality Group",
  role: "Sales Consultant",
  isDemo: true,
};

export default function SalesPilot2Demo() {
  return (
    <div className="salespilot2-root">
      <MotionConfig reducedMotion="user">
        <WorkspaceDashboard
          profile={DEMO_PROFILE}
          initialLeads={INITIAL_LEADS}
          initialFollowUps={INITIAL_FOLLOW_UPS}
          initialActivities={INITIAL_ACTIVITIES}
          initialQuotes={INITIAL_QUOTES}
          initialProducts={INITIAL_PRODUCTS}
          initialAutomations={INITIAL_AUTOMATIONS}
          onSignOut={() => window.location.assign("/")}
        />
      </MotionConfig>
    </div>
  );
}
