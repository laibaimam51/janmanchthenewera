import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "./use-session";

export type Profile = {
  id: string;
  name: string;
  avatar_url: string | null;
  chapter_id: string | null;
  xp_points: number;
  tier: "saathi" | "prahari" | "sevak" | "nagrik_ratna" | "jan_neta";
  aadhaar_verified: boolean;
  institution_name: string | null;
  internship_hours: number;
};

export function useProfile() {
  const { user, loading: authLoading } = useSession();
  const q = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Profile | null> => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        // Explicit columns: phone is not readable by clients.
        .select("id,name,avatar_url,chapter_id,xp_points,tier,aadhaar_verified,institution_name,internship_hours")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data as Profile | null;
    },
  });
  return { ...q, profile: q.data ?? null, authLoading };
}
