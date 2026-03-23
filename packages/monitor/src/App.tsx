import { useEffect } from "react";
import { ConnectionStatus } from "@/components/ConnectionStatus";
import { PolicyList } from "@/components/PolicyList";
import { AddPolicyForm } from "@/components/AddPolicyForm";
import { ScriptTree } from "@/components/ScriptTree";
import { useConnectionStore } from "@/store/connectionStore";
import { usePolicyStore } from "@/store/policyStore";
import { Shield, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

function App() {
  const { connect, isConnected } = useConnectionStore();
  const { refreshAll, policies, loadFromStorage } = usePolicyStore();

  // Auto-connect on mount
  useEffect(() => {
    connect();
  }, [connect]);

  // Load policies from storage when connected
  useEffect(() => {
    if (isConnected) {
      loadFromStorage();
    }
  }, [isConnected, loadFromStorage]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!isConnected) return;

    const interval = setInterval(() => {
      refreshAll();
    }, 30000);

    return () => clearInterval(interval);
  }, [isConnected, refreshAll]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Insurance Arkade Monitor</h1>
              <p className="text-xs text-muted-foreground">
                Bitcoin-backed collateral dashboard
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {isConnected && policies.size > 0 && (
              <Button size="sm" variant="outline" onClick={refreshAll}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh All
              </Button>
            )}
            <ConnectionStatus />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Sidebar */}
          <div className="space-y-6">
            <AddPolicyForm />
            <ScriptTree />
          </div>

          {/* Policy List */}
          <div className="lg:col-span-2">
            <h2 className="text-lg font-semibold mb-4">Tracked Policies</h2>
            <PolicyList />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t mt-auto">
        <div className="container mx-auto px-4 py-4 text-center text-sm text-muted-foreground">
          <p>
            Insurance Collateral Protocol powered by{" "}
            <a
              href="https://arkade.computer"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-foreground"
            >
              Arkade
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;
