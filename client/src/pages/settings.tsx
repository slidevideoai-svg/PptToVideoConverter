import { useState, useEffect } from "react";
import { Save, TestTube, RefreshCw, AlertCircle, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import Header from "@/components/header";
import Sidebar from "@/components/sidebar";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ApiConfigResponse } from "@/lib/types";

export default function Settings() {
  const [endpointUrl, setEndpointUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [headers, setHeaders] = useState("");
  const [isAutoRetry, setIsAutoRetry] = useState(false);
  const [maxRetries, setMaxRetries] = useState("3");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: config, isLoading } = useQuery<ApiConfigResponse>({
    queryKey: ["/api/config"],
    retry: false,
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (data: { endpointUrl: string; apiKey?: string; headers?: any }) => {
      return apiRequest("POST", "/api/config", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/config"] });
      toast({
        title: "Success",
        description: "Settings saved successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings",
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

  // Initialize form values when config is loaded
  useEffect(() => {
    if (config) {
      setEndpointUrl(config.endpointUrl || "");
      setHeaders(config.headers ? JSON.stringify(config.headers, null, 2) : "");
    }
  }, [config]);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!endpointUrl) {
      toast({
        title: "Error",
        description: "API endpoint URL is required",
        variant: "destructive",
      });
      return;
    }

    let parsedHeaders;
    if (headers) {
      try {
        parsedHeaders = JSON.parse(headers);
      } catch {
        toast({
          title: "Error", 
          description: "Invalid JSON format in headers field",
          variant: "destructive",
        });
        return;
      }
    }

    saveConfigMutation.mutate({
      endpointUrl,
      apiKey: apiKey || undefined,
      headers: parsedHeaders,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <Sidebar />
        
        <main className="flex-1 p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Header */}
            <div>
              <h1 className="text-3xl font-heading font-bold text-foreground">Settings</h1>
              <p className="text-muted-foreground mt-1">
                Configure your API settings and application preferences
              </p>
            </div>

            {/* API Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  API Configuration
                  {config?.hasApiKey ? (
                    <CheckCircle className="ml-2 h-5 w-5 text-success" />
                  ) : (
                    <AlertCircle className="ml-2 h-5 w-5 text-destructive" />
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!config && !isLoading && (
                  <Alert className="mb-6">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      No API configuration found. Please configure your API settings to start converting presentations.
                    </AlertDescription>
                  </Alert>
                )}

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="endpointUrl">API Endpoint URL *</Label>
                      <Input
                        id="endpointUrl"
                        type="url"
                        placeholder="https://api.example.com/ppt-to-video"
                        value={endpointUrl}
                        onChange={(e) => setEndpointUrl(e.target.value)}
                        required
                        data-testid="input-endpoint-url"
                      />
                      <p className="text-xs text-muted-foreground">
                        The API endpoint that will process your PPT conversions
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="apiKey">API Key</Label>
                      <Input
                        id="apiKey"
                        type="password"
                        placeholder="Enter your API key"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        data-testid="input-api-key"
                      />
                      <p className="text-xs text-muted-foreground">
                        Optional authentication key for your API
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="headers">Custom Headers (JSON)</Label>
                    <Textarea
                      id="headers"
                      placeholder='{"Content-Type": "application/json", "X-API-Version": "v1"}'
                      value={headers}
                      onChange={(e) => setHeaders(e.target.value)}
                      className="h-24 font-mono text-sm"
                      data-testid="textarea-headers"
                    />
                    <p className="text-xs text-muted-foreground">
                      Additional headers to send with API requests (optional)
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => testConnectionMutation.mutate()}
                      disabled={testConnectionMutation.isPending || !endpointUrl}
                      data-testid="button-test-connection"
                    >
                      {testConnectionMutation.isPending ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <TestTube className="mr-2 h-4 w-4" />
                      )}
                      Test Connection
                    </Button>

                    <Button
                      type="submit"
                      disabled={saveConfigMutation.isPending}
                      className="btn-primary text-primary-foreground"
                      data-testid="button-save-settings"
                    >
                      {saveConfigMutation.isPending ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-2 h-4 w-4" />
                      )}
                      Save Settings
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            {/* Processing Options */}
            <Card>
              <CardHeader>
                <CardTitle>Processing Options</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto Retry Failed Conversions</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically retry failed conversions up to the specified limit
                    </p>
                  </div>
                  <Switch
                    checked={isAutoRetry}
                    onCheckedChange={setIsAutoRetry}
                    data-testid="switch-auto-retry"
                  />
                </div>

                {isAutoRetry && (
                  <div className="space-y-2">
                    <Label htmlFor="maxRetries">Maximum Retry Attempts</Label>
                    <Input
                      id="maxRetries"
                      type="number"
                      min="1"
                      max="10"
                      value={maxRetries}
                      onChange={(e) => setMaxRetries(e.target.value)}
                      className="w-32"
                      data-testid="input-max-retries"
                    />
                  </div>
                )}

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-semibold text-foreground">Default Video Settings</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="videoQuality">Video Quality</Label>
                      <select 
                        id="videoQuality"
                        className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        data-testid="select-video-quality"
                      >
                        <option value="720p">HD (720p)</option>
                        <option value="1080p">Full HD (1080p)</option>
                        <option value="4k">4K Ultra HD</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="frameRate">Frame Rate</Label>
                      <select 
                        id="frameRate"
                        className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                        data-testid="select-frame-rate"
                      >
                        <option value="24">24 fps</option>
                        <option value="30">30 fps</option>
                        <option value="60">60 fps</option>
                      </select>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Notification Settings */}
            <Card>
              <CardHeader>
                <CardTitle>Notifications</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Conversion Complete Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified when your video conversions are complete
                    </p>
                  </div>
                  <Switch defaultChecked data-testid="switch-conversion-notifications" />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Error Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Get notified when conversions fail
                    </p>
                  </div>
                  <Switch defaultChecked data-testid="switch-error-notifications" />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Progress Updates</Label>
                    <p className="text-sm text-muted-foreground">
                      Show real-time progress updates during conversion
                    </p>
                  </div>
                  <Switch defaultChecked data-testid="switch-progress-notifications" />
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
