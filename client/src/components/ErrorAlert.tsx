import React from 'react';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Button } from './ui/button';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';

interface ErrorAlertProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  variant?: 'default' | 'destructive';
}

const ErrorAlert: React.FC<ErrorAlertProps> = ({
  title = 'Error',
  message,
  onRetry,
  onDismiss,
  variant = 'destructive'
}) => {
  return (
    <Alert variant={variant} className="my-4">
      <AlertTriangle className="h-4 w-4" />
      <div className="flex-1">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="mt-2">
          {message}
        </AlertDescription>
      </div>
      <div className="flex space-x-2 ml-4">
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="h-8"
          >
            <RefreshCw className="mr-1 h-3 w-3" />
            Retry
          </Button>
        )}
        {onDismiss && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="h-8 w-8 p-0"
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
    </Alert>
  );
};

export default ErrorAlert;

// Specialized error components
export const NetworkErrorAlert: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => (
  <ErrorAlert
    title="Connection Error"
    message="Unable to connect to the server. Please check your internet connection and try again."
    onRetry={onRetry}
  />
);

export const ValidationErrorAlert: React.FC<{ errors: string[]; onDismiss?: () => void }> = ({ 
  errors, 
  onDismiss 
}) => (
  <ErrorAlert
    title="Validation Error"
    message={
      errors.length === 1 
        ? errors[0] 
        : `Please fix the following errors:\n• ${errors.join('\n• ')}`
    }
    variant="destructive"
    onDismiss={onDismiss}
  />
);

export const PermissionErrorAlert: React.FC = () => (
  <ErrorAlert
    title="Permission Denied"
    message="You don't have permission to perform this action. Please contact an administrator if you believe this is an error."
    variant="destructive"
  />
);