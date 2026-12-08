import { useCallback, useEffect, useState } from "react";
import { userService } from "@/services/user.service";
import type { SavedAddress, User } from "@/types";
import { handleAppError } from "@/utils/errorHandler";

export function useProfile() {
  const [profile, setProfile] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, addressesRes] = await Promise.all([
        userService.getProfile(),
        userService.getAddresses(),
      ]);
      setProfile(profileRes.data);
      setAddresses(Array.isArray(addressesRes.data) ? addressesRes.data : []);
    } catch (err) {
      const normalized = handleAppError(err, "useProfile");
      setError(normalized.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  return { profile, addresses, loading, error, refetch: fetchProfile };
}
