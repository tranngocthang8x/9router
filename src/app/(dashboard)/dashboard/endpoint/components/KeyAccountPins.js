"use client";

import { useState } from "react";
import PropTypes from "prop-types";

const connectionLabel = (connection) =>
  connection.displayName || connection.name || connection.email || connection.id;

export default function KeyAccountPins({ connections = {}, onChange }) {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const count = Object.values(connections).reduce((total, ids) => total + ids.length, 0);

  const toggleOpen = async () => {
    setOpen(!open);
    if (open || accounts !== null) return;
    setLoadFailed(false);
    try {
      const response = await fetch("/api/providers");
      if (!response.ok) throw new Error("Failed to load provider accounts");
      setAccounts((await response.json()).connections || []);
    } catch {
      setLoadFailed(true);
    }
  };

  const toggleAccount = (provider, id, checked) => {
    const current = connections[provider] || [];
    const next = checked ? [...current, id] : current.filter((value) => value !== id);
    const updated = { ...connections };
    if (next.length) updated[provider] = next;
    else delete updated[provider];
    onChange(updated);
  };

  const byProvider = new Map();
  for (const account of accounts || []) {
    if (!byProvider.has(account.provider)) byProvider.set(account.provider, []);
    byProvider.get(account.provider).push(account);
  }
  const knownIds = new Set((accounts || []).map((account) => account.id));
  const missing = accounts === null ? [] : Object.entries(connections).flatMap(([provider, ids]) =>
    ids.filter((id) => !knownIds.has(id)).map((id) => ({ provider, id }))
  );

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-4" data-testid="key-account-pins">
      <button
        type="button"
        onClick={toggleOpen}
        aria-expanded={open}
        className="flex items-center justify-between gap-2 text-left text-sm font-medium text-text-main"
      >
        <span>Provider accounts</span>
        <span className="flex items-center gap-1 text-xs text-text-muted">
          {count ? `${count} selected` : "All accounts"}
          <span aria-hidden="true" className="material-symbols-outlined text-base">
            {open ? "expand_less" : "expand_more"}
          </span>
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-text-muted">
            Requests use the selected accounts for each provider. A provider with no selection uses its full account pool.
          </p>
          {loadFailed && <p role="alert" className="text-xs text-danger">Could not load accounts. Reopen this section to retry.</p>}
          {accounts === null && !loadFailed && <p role="status" className="text-xs text-text-muted">Loading accounts…</p>}
          {accounts?.length === 0 && <p className="text-xs text-text-muted">No connected accounts.</p>}
          {[...byProvider].map(([provider, list]) => (
            <fieldset key={provider} className="flex flex-wrap gap-x-4 gap-y-2">
              <legend className="mb-1 text-xs font-medium text-text-main">{provider === "codex" ? "Codex" : provider}</legend>
              {list.map((account) => (
                <label key={account.id} className="flex items-center gap-2 text-xs text-text-main">
                  <input
                    type="checkbox"
                    checked={(connections[provider] || []).includes(account.id)}
                    onChange={(event) => toggleAccount(provider, account.id, event.target.checked)}
                  />
                  {connectionLabel(account)}
                  {provider === "codex" && account.providerSpecificData?.chatgptPlanType && (
                    <span className="capitalize text-text-muted">{account.providerSpecificData.chatgptPlanType}</span>
                  )}
                  {account.isActive === false && <span className="text-warning">Inactive</span>}
                </label>
              ))}
            </fieldset>
          ))}
          {missing.map(({ provider, id }) => (
            <label key={`${provider}:${id}`} className="flex items-center gap-2 text-xs text-warning">
              <input type="checkbox" checked onChange={() => toggleAccount(provider, id, false)} />
              {provider} · Deleted account {id.slice(0, 8)}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

KeyAccountPins.propTypes = {
  connections: PropTypes.objectOf(PropTypes.arrayOf(PropTypes.string)),
  onChange: PropTypes.func.isRequired,
};
