import { useEffect, useState } from "react";
import { getLanguage, subscribeLanguage, tf, t } from "@/lib/i18n";

export function useI18n() {
  const [lang, setLang] = useState(getLanguage());
  useEffect(() => subscribeLanguage(setLang), []);
  return { lang, t, tf };
}
