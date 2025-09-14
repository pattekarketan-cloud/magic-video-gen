import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Activity } from 'lucide-react';

interface WebhookStatusIndicatorProps {
  activeCount: number;
  totalWebhooks: number;
}

export const WebhookStatusIndicator: React.FC<WebhookStatusIndicatorProps> = ({
  activeCount = 0,
  totalWebhooks = 10
}) => {
  const availableCount = totalWebhooks - activeCount;
  
  const getStatusColor = () => {
    if (availableCount === 0) return 'destructive';
    if (availableCount <= 2) return 'default';
    return 'secondary';
  };

  const getStatusText = () => {
    if (availableCount === 0) return 'Server Overloaded';
    if (availableCount <= 2) return 'High Load';
    return 'Available';
  };

  return (
    <Card className="p-3 border-border/20 bg-gradient-subtle">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-foreground">Server Status</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={getStatusColor()} className="text-xs">
            {getStatusText()}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {availableCount}/{totalWebhooks} available
          </span>
        </div>
      </div>
    </Card>
  );
};