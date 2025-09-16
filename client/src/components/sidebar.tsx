import { Link, useLocation } from "wouter";
import { Home, Upload, FolderOpen, Download, Settings, Palette } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ApiConfigResponse } from "@/lib/types";
import { NotificationCenter } from "@/components/notification-center";

interface NavItem {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}

const navItems: NavItem[] = [
  { href: "/", icon: Home, label: "Dashboard" },
  { href: "/upload", icon: Upload, label: "Upload" },
  { href: "/projects", icon: FolderOpen, label: "Projects" },
  { href: "/templates", icon: Palette, label: "Templates" },
  { href: "/downloads", icon: Download, label: "Downloads" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [endpointUrl, setEndpointUrl] = useState("");
  const [apiKey, setApiKey] = useState("");

  const { data: config } = useQuery<ApiConfigResponse>({
    queryKey: ["/api/config"],
    retry: false,
  });

  // Initialize form values when config is loaded
  useEffect(() => {
    if (config?.endpointUrl) {
      setEndpointUrl(config.endpointUrl);
    }
  }, [config]);

  const saveConfigMutation = useMutation({
    mutationFn: async (data: { endpointUrl: string; apiKey?: string }) => {
      return apiRequest("POST", "/api/config", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
      toast({
        title: "Success",
        description: "API configuration saved successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error", 
        description: "Failed to save API configuration",
        variant: "destructive",
      });
    },
  });

  const testConnectionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/config/test", {});
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Success",
        description: data.message || "API connection test successful",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "API connection test failed",
        variant: "destructive",
      });
    },
  });

  const handleSaveConfig = () => {
    if (!endpointUrl) {
      toast({
        title: "Error",
        description: "Endpoint URL is required",
        variant: "destructive",
      });
      return;
    }
    
    saveConfigMutation.mutate({
      endpointUrl,
      apiKey: apiKey || undefined,
    });
  };

  return (
    <aside className="w-64 bg-card border-r border-border flex-shrink-0 flex flex-col">
      {/* Header with Notifications */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-foreground">AnimakerAI</h2>
          <NotificationCenter />
        </div>
      </div>
      
      <nav className="p-4 space-y-2 flex-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href;
          
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center space-x-3 px-4 py-3 rounded-lg transition-all cursor-pointer",
                  isActive 
                    ? "sidebar-active text-primary" 
                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className="h-5 w-5" />
                <span className="font-medium">{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>
      
      {/* API Configuration Panel */}
      <div className="p-4 border-t border-border">
        <h3 className="font-heading font-semibold text-foreground mb-3">API Configuration</h3>
        <div className="space-y-3">
          <div>
            <Label className="text-sm font-medium text-muted-foreground">
              Endpoint URL
            </Label>
            <Input
              type="url"
              placeholder="https://api.example.com/convert"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              className="mt-1"
              data-testid="input-endpoint-url"
            />
          </div>
          
          <div>
            <Label className="text-sm font-medium text-muted-foreground">
              API Key
            </Label>
            <Input
              type="password"
              placeholder="Enter your API key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1"
              data-testid="input-api-key"
            />
          </div>
          
          <div className="space-y-2">
            <Button 
              onClick={handleSaveConfig}
              disabled={saveConfigMutation.isPending}
              className="w-full btn-primary text-primary-foreground"
              data-testid="button-save-config"
            >
              {saveConfigMutation.isPending ? "Saving..." : "Save Config"}
            </Button>
            
            <Button
              variant="outline"
              onClick={() => testConnectionMutation.mutate()}
              disabled={testConnectionMutation.isPending || !config?.endpointUrl}
              className="w-full"
              data-testid="button-test-connection"
            >
              {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
