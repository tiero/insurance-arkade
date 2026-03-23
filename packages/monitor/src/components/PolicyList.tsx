import { usePolicyStore } from "@/store/policyStore";
import { PolicyCard } from "./PolicyCard";

export function PolicyList() {
  const { policies, refreshPolicy, removePolicy } = usePolicyStore();

  if (policies.size === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No policies tracked yet.</p>
        <p className="text-sm mt-2">
          Add a policy using the holder and insurer public keys.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from(policies.entries()).map(([address, tracked]) => (
        <PolicyCard
          key={address}
          address={address}
          holderPubkey={tracked.holderPubkeyHex}
          insurerPubkey={tracked.insurerPubkeyHex}
          startDate={tracked.startDate}
          startTimestamp={tracked.startTimestamp}
          vtxos={tracked.vtxos}
          lastUpdated={tracked.lastUpdated}
          onRefresh={() => refreshPolicy(address)}
          onRemove={() => removePolicy(address)}
        />
      ))}
    </div>
  );
}
