import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { isDemoLoginEnabled } from "@/lib/demo-login.functions";

export function useDemoLoginEnabled(initialEnabled?: boolean) {
  const check = useServerFn(isDemoLoginEnabled);
  const { data } = useQuery({
    queryKey: ["demo-login-enabled"],
    queryFn: () => check(),
    initialData: initialEnabled,
    staleTime: Infinity,
  });
  return data === true;
}
