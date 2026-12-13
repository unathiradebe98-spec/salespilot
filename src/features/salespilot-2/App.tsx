import { useState } from "react";
import { MotionConfig, motion } from "motion/react";
import { AuthScreen } from "./components/AuthScreen";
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
import { VIEW_TRANSITION } from "./utils/motion";

const DEMO_PROFILE: UserProfile = {
  name: "Guest preview",
  email: "demo@salespilot.co.za",
  organizationName: "Northstar Hospitality Group",
  role: "Sales Consultant",
  isDemo: true,
};

function getInitialProfile(): UserProfile | null {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    if (params.get("autostart") === "1") {
      return DEMO_PROFILE;
    }
  }
  return null;
}

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(getInitialProfile);

  return (
    <MotionConfig reducedMotion="user">
      {!profile ? (
        <motion.div
          key="auth"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={VIEW_TRANSITION}
        >
          <AuthScreen
            onAuthenticated={(p) => setProfile(p)}
            onEnterDemo={() => setProfile(DEMO_PROFILE)}
          />
        </motion.div>
      ) : (
        <motion.div
          key="workspace"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={VIEW_TRANSITION}
        >
          <WorkspaceDashboard
            profile={profile}
            initialLeads={INITIAL_LEADS}
            initialFollowUps={INITIAL_FOLLOW_UPS}
            initialActivities={INITIAL_ACTIVITIES}
            initialQuotes={INITIAL_QUOTES}
            initialProducts={INITIAL_PRODUCTS}
            initialAutomations={INITIAL_AUTOMATIONS}
            onSignOut={() => setProfile(null)}
          />
        </motion.div>
      )}
    </MotionConfig>
  );
}
