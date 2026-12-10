"use client";
import { useEffect, useState } from "react";
import { MCP_PATH, REFRESH_MS, SITE_URL } from "@/lib/config";
import { t } from "@/lib/i18n";
import { usePrefs } from "./providers";

/** "Your AI assistant can ask Bamjang too": the MCP endpoint, with a copy button. */
export function AgentBox() {
  const { lang } = usePrefs();
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState(`${SITE_URL}${MCP_PATH}`);
  useEffect(() => {
    // Show the address of the deployment the person is on (preview, local, or production).
    const h = setTimeout(() => setUrl(`${window.location.origin}${MCP_PATH}`), 0);
    return () => clearTimeout(h);
  }, []);
  return (
    <section aria-labelledby="agent" className="mt-10 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
      <h2 id="agent" className="text-lg font-bold">{t("agentTitle", lang)}</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t("agentBody", lang)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-xl border border-line bg-bg px-3 py-2.5 font-mono text-sm">
          {url}
        </code>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), REFRESH_MS.copiedBadge);
            } catch {
              /* clipboard blocked: the URL is visible to copy by hand */
            }
          }}
          className="h-11 rounded-xl border border-line px-4 text-sm font-semibold hover:border-accent"
        >
          {copied ? t("copied", lang) : t("copy", lang)}
        </button>
      </div>
      <p className="mt-3 text-xs text-muted">{t("agentHow", lang)}</p>
    </section>
  );
}
