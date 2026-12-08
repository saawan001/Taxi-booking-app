import { useEffect, useState } from "react";
import { locationService } from "@/services/location.service";
import type { LocationSuggestion } from "@/types";
import { useDebounce } from "./useDebounce";

export function useLocationSearch(query: string) {
  const debouncedQuery = useDebounce(query, 300);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    locationService
      .autocomplete(debouncedQuery, controller.signal)
      .then((res) => {
        const raw = res.data;
        if (Array.isArray(raw)) {
          setSuggestions(raw);
        } else if (raw && Array.isArray(raw.results)) {
          setSuggestions(
            raw.results.map((item) => ({
              id: item.place_id,
              place_id: item.place_id,
              label: item.name,
              name: item.name,
              address: item.formatted_address,
              formatted_address: item.formatted_address,
              latitude: item.latitude,
              longitude: item.longitude,
            }))
          );
        } else {
          setSuggestions([]);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  return { suggestions, loading };
}
