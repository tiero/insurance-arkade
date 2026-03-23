import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EXIT_DELAY_SECONDS, INSURER_FINAL_SECONDS } from "@insurance-arkade/core";

function formatDelay(seconds: number): string {
  const hours = seconds / 3600;
  if (hours < 48) {
    return `${hours}h`;
  }
  const days = Math.round(hours / 24);
  return `${days} days`;
}

const LEAVES = [
  {
    index: 0,
    name: "Forfeit",
    signers: ["Holder", "Insurer", "Server"],
    timelockSeconds: null as number | null,
    description: "Cooperative close - all parties agree",
  },
  {
    index: 1,
    name: "Insurer Claim",
    signers: ["Insurer", "Server"],
    timelockSeconds: null as number | null,
    description: "Insurer claims collateral (valid claim)",
  },
  {
    index: 2,
    name: "Holder Recovery",
    signers: ["Holder", "Server"],
    timelockSeconds: Number(EXIT_DELAY_SECONDS),
    description: "Holder recovers if insurer ghosts",
  },
  {
    index: 3,
    name: "Onchain Coop",
    signers: ["Holder", "Insurer"],
    timelockSeconds: Number(EXIT_DELAY_SECONDS),
    description: "Cooperative close after server exit",
  },
  {
    index: 4,
    name: "Insurer Final",
    signers: ["Insurer"],
    timelockSeconds: Number(INSURER_FINAL_SECONDS),
    description: "Insurer's final fallback (~1 year)",
  },
];

export function ScriptTree() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Tapscript Spending Paths</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {LEAVES.map((leaf) => (
            <div
              key={leaf.index}
              className="border rounded-lg p-4 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Leaf {leaf.index}</Badge>
                  <span className="font-medium">{leaf.name}</span>
                </div>
                {leaf.timelockSeconds && (
                  <Badge variant="secondary">
                    {formatDelay(leaf.timelockSeconds)}
                  </Badge>
                )}
              </div>
              <div className="text-sm text-muted-foreground mb-2">
                {leaf.description}
              </div>
              <div className="flex gap-1">
                {leaf.signers.map((signer) => (
                  <Badge key={signer} variant="outline" className="text-xs">
                    {signer}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
