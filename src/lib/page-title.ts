import { useEffect } from "react";

const APP = "Laundromat Management System";

/** Sets the browser tab title for the page, e.g. "End of day · Laundromat Management System". */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · ${APP}`;
  }, [title]);
}
