import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePolicyStore } from "@/store/policyStore";
import { Plus, Loader2 } from "lucide-react";

function getDefaultDate(): string {
  const today = new Date();
  return today.toISOString().split("T")[0];
}

export function AddPolicyForm() {
  const [holderPubkey, setHolderPubkey] = useState("");
  const [insurerPubkey, setInsurerPubkey] = useState("");
  const [startDate, setStartDate] = useState(getDefaultDate());
  const { addPolicy, isLoading, error } = usePolicyStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holderPubkey || !insurerPubkey || !startDate) return;

    // Convert date to UTC 12:00 PM timestamp
    const date = new Date(startDate + "T12:00:00Z");
    await addPolicy(holderPubkey, insurerPubkey, date);
    setHolderPubkey("");
    setInsurerPubkey("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Track New Policy</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              Holder Public Key (hex)
            </label>
            <Input
              placeholder="32 bytes x-only pubkey..."
              value={holderPubkey}
              onChange={(e) => setHolderPubkey(e.target.value)}
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              Insurer Public Key (hex)
            </label>
            <Input
              placeholder="32 bytes x-only pubkey..."
              value={insurerPubkey}
              onChange={(e) => setInsurerPubkey(e.target.value)}
              disabled={isLoading}
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              Policy Start Date (12:00 PM UTC)
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={isLoading}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button
            type="submit"
            disabled={isLoading || !holderPubkey || !insurerPubkey}
            className="w-full"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Plus className="mr-2 h-4 w-4" />
                Track Policy
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
