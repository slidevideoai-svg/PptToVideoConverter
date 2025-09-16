import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Settings } from "lucide-react";
import { ApiConfigResponse } from "@/lib/types";

export default function ApiConfigModal() {
  const [open, setOpen] = useState(false);
  const [endpointUrl, setEndpointUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [headers, setHeaders] = useState("");
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: config } = useQuery<ApiConfigResponse>({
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
        description: "API configuration saved successfully",
      });
      setOpen(false);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!endpointUrl) {
      toast({
        title: "Error", 
        description: "Endpoint URL is required",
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
          description: "Invalid JSON in headers field",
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

  // Set initial values when config is loaded
  useEffect(() => {
    if (config) {
      setEndpointUrl(config.endpointUrl || "");
      setHeaders(config.headers ? JSON.stringify(config.headers, null, 2) : "");
    }
  }, [config]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-open-api-config">
          <Settings className="mr-2 h-4 w-4" />
          API Settings
        </Button>
      </DialogTrigger>
      
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>API Configuration</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="endpointUrl">API Endpoint URL</Label>
            <Input
              id="endpointUrl"
              type="url"
              placeholder="https://api.example.com/ppt-to-video"
              value={endpointUrl}
              onChange={(e) => setEndpointUrl(e.target.value)}
              className="mt-1"
              data-testid="input-modal-endpoint-url"
            />
            <p className="text-xs text-muted-foreground mt-1">
              The API endpoint that will process PPT conversions
            </p>
          </div>
          
          <div>
            <Label htmlFor="apiKey">Authentication Key</Label>
            <Input
              id="apiKey"
              type="password"
              placeholder="Enter your API key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1"
              data-testid="input-modal-api-key"
            />
          </div>
          
          <div>
            <Label htmlFor="headers">Request Headers (JSON)</Label>
            <Textarea
              id="headers"
              placeholder='{"Content-Type": "application/json", "X-API-Version": "v1"}'
              value={headers}
              onChange={(e) => setHeaders(e.target.value)}
              className="mt-1 h-20 resize-none font-mono text-sm"
              data-testid="textarea-headers"
            />
          </div>
          
          <div className="flex items-center justify-between pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => testConnectionMutation.mutate()}
              disabled={testConnectionMutation.isPending || !config?.endpointUrl}
              data-testid="button-modal-test-connection"
            >
              {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
            </Button>
            
            <div className="space-x-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saveConfigMutation.isPending}
                className="btn-primary text-primary-foreground"
                data-testid="button-save"
              >
                {saveConfigMutation.isPending ? "Saving..." : "Save Configuration"}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
