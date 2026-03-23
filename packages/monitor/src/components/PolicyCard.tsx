import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatSats, formatAddress } from "@/lib/utils";
import { RefreshCw, Trash2, ExternalLink, Copy, Check } from "lucide-react";
import { useState } from "react";
import type { PolicyVtxo } from "@insurance-arkade/core";

function CopyButton({ value, className = "" }: { value: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className={`text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 ${className}`}
      title="Copy to clipboard"
    >
      {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

interface PolicyCardProps {
  address: string;
  holderPubkey: string;
  insurerPubkey: string;
  startDate: Date;
  startTimestamp: bigint;
  vtxos: PolicyVtxo[];
  lastUpdated: Date;
  onRefresh: () => void;
  onRemove: () => void;
}

export function PolicyCard({
  address,
  holderPubkey,
  insurerPubkey,
  startDate,
  startTimestamp,
  vtxos,
  lastUpdated,
  onRefresh,
  onRemove,
}: PolicyCardProps) {
  const totalBalance = vtxos.reduce((sum, v) => sum + v.value, 0n);
  const hasBalance = totalBalance > 0n;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">
          Policy
          <Badge variant={hasBalance ? "success" : "secondary"} className="ml-2">
            {hasBalance ? "Active" : "Empty"}
          </Badge>
        </CardTitle>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" onClick={onRefresh}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" onClick={onRemove}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Address</div>
            <div className="font-mono text-sm flex items-center gap-2">
              {formatAddress(address, 12)}
              <CopyButton value={address} />
              <a
                href={`https://arkade.space/address/${address}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Balance</div>
              <div className="text-lg font-semibold">
                {formatSats(totalBalance)}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">VTXOs</div>
              <div className="text-lg font-semibold">{vtxos.length}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Start</div>
              <div className="text-sm flex items-center gap-1">
                {startDate.toLocaleDateString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Start Timestamp</div>
              <div className="text-sm font-mono flex items-center gap-1">
                {startTimestamp.toString()}
                <CopyButton value={startTimestamp.toString()} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground mb-1">Holder</div>
              <div className="font-mono text-xs flex items-center gap-1">
                <span className="truncate">{formatAddress(holderPubkey, 6)}</span>
                <CopyButton value={holderPubkey} />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground mb-1">Insurer</div>
              <div className="font-mono text-xs flex items-center gap-1">
                <span className="truncate">{formatAddress(insurerPubkey, 6)}</span>
                <CopyButton value={insurerPubkey} />
              </div>
            </div>
          </div>

          {vtxos.length > 0 && (
            <div>
              <div className="text-xs text-muted-foreground mb-1">VTXOs (CLI format)</div>
              <div className="space-y-1">
                {vtxos.map((vtxo) => {
                  const vtxoId = `${vtxo.txid}:${vtxo.vout}`;
                  return (
                    <div key={vtxoId} className="font-mono text-xs flex items-center gap-1">
                      <span className="truncate">{formatAddress(vtxo.txid, 8)}:{vtxo.vout}</span>
                      <CopyButton value={vtxoId} />
                      <span className="text-muted-foreground ml-1">
                        ({formatSats(vtxo.value)})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-xs text-muted-foreground">
            Updated: {lastUpdated.toLocaleTimeString()}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
