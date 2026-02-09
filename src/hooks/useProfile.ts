import { useState, useEffect } from "react";

const PROFILE_KEY = "couple-profile";

interface Profile {
  name: string;
  partnerName: string;
}

const defaultProfile: Profile = { name: "", partnerName: "" };

export function useProfile() {
  const [profile, setProfile] = useState<Profile>(() => {
    try {
      const stored = localStorage.getItem(PROFILE_KEY);
      return stored ? JSON.parse(stored) : defaultProfile;
    } catch {
      return defaultProfile;
    }
  });

  const [isSetup, setIsSetup] = useState(() => {
    try {
      const stored = localStorage.getItem(PROFILE_KEY);
      if (!stored) return false;
      const p = JSON.parse(stored);
      return p.name && p.partnerName;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    setIsSetup(!!(profile.name && profile.partnerName));
  }, [profile]);

  const saveProfile = (name: string, partnerName: string) => {
    setProfile({ name, partnerName });
  };

  const resetProfile = () => {
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem("couple-moments");
    setProfile(defaultProfile);
  };

  return { profile, isSetup, saveProfile, resetProfile };
}
