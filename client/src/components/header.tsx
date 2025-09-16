import { Settings, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useQuery } from "@tanstack/react-query";
import { ApiConfigResponse } from "@/lib/types";

export default function Header() {
  const { data: config } = useQuery<ApiConfigResponse>({
    queryKey: ["/api/config"],
    retry: false,
  });

  const isConnected = config?.hasApiKey && config?.endpointUrl;

  return (
    <header className="bg-card border-b border-border sticky top-0 z-50">
      <div className="px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 gradient-bg rounded-xl flex items-center justify-center">
                <Play className="text-white text-lg fill-current" />
              </div>
              <div>
                <h1 className="text-xl font-heading font-bold text-foreground">PPT to Video</h1>
                <p className="text-sm text-muted-foreground">Convert presentations to videos</p>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            {/* API Status Indicator */}
            <div className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${
              isConnected ? 'bg-success/10' : 'bg-destructive/10'
            }`}>
              <div className={`w-2 h-2 rounded-full animate-pulse ${
                isConnected ? 'bg-success' : 'bg-destructive'
              }`} />
              <span className={`text-sm font-medium ${
                isConnected ? 'text-success' : 'text-destructive'
              }`}>
                {isConnected ? 'API Connected' : 'API Not Configured'}
              </span>
            </div>
            
            {/* Settings Button */}
            <Button variant="ghost" size="sm" data-testid="button-settings">
              <Settings className="h-4 w-4 text-muted-foreground" />
            </Button>
            
            {/* User Profile */}
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                U
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
    </header>
  );
}
