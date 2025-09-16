import { Settings, Play, LogOut, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/contexts/auth-context";
import { ApiConfigResponse } from "@/lib/types";

export default function Header() {
  const { user, logout } = useAuth();
  const { data: config } = useQuery<ApiConfigResponse>({
    queryKey: ["/api/config"],
    retry: false,
  });

  const isConnected = config?.hasApiKey && config?.endpointUrl;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      // Error handled in auth context
    }
  };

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
            <Link href="/settings">
              <Button variant="ghost" size="sm" data-testid="button-settings">
                <Settings className="h-4 w-4 text-muted-foreground" />
              </Button>
            </Link>
            
            {/* User Profile Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full p-0" data-testid="button-user-menu">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground text-sm font-medium">
                      {user?.username?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user?.username}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      Logged in
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings" className="w-full">
                    <User className="mr-2 h-4 w-4" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} data-testid="button-logout">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
