import { useConnectionStore } from "@/store/connectionStore";
import { Badge } from "@/components/ui/badge";
import { Wifi, Loader2 } from "lucide-react";

export function ConnectionStatus() {
  const { isConnected, isConnecting, serverUrl } = useConnectionStore();

  if (isConnecting) {
    return (
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-yellow-500" />
        <span className="text-xs text-muted-foreground">Connecting...</span>
      </div>
    );
  }

  if (!isConnected) {
    return null;
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <Wifi className="h-4 w-4 text-green-500" />
        <Badge variant="success">Connected</Badge>
      </div>
      <span className="text-xs text-muted-foreground">{serverUrl}</span>
    </div>
  );
}
