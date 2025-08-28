import { toast } from "@/hooks/use-toast";

export interface ApiError {
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
  status?: number;
}

export class ErrorHandler {
  static handleApiError(error: unknown, customMessage?: string): void {
    console.error('API Error:', error);
    
    let errorMessage = customMessage || "An unexpected error occurred";
    let variant: "default" | "destructive" = "destructive";

    if (error instanceof Response) {
      // Handle HTTP response errors
      switch (error.status) {
        case 400:
          errorMessage = "Invalid request. Please check your input.";
          break;
        case 401:
          errorMessage = "You are not authorized to perform this action.";
          break;
        case 403:
          errorMessage = "You don't have permission to perform this action.";
          break;
        case 404:
          errorMessage = "The requested resource was not found.";
          break;
        case 422:
          errorMessage = "Invalid data provided. Please check the form.";
          break;
        case 500:
          errorMessage = "Server error. Please try again later.";
          break;
        default:
          errorMessage = `Request failed with status ${error.status}`;
      }
    } else if (error instanceof Error) {
      // Handle JavaScript errors
      if (error.name === 'ValidationError') {
        errorMessage = "Please check the form for validation errors.";
      } else if (error.name === 'NetworkError') {
        errorMessage = "Network error. Please check your connection.";
      } else {
        errorMessage = error.message || "An error occurred";
      }
    } else if (typeof error === 'string') {
      errorMessage = error;
    }

    toast({
      title: "Error",
      description: errorMessage,
      variant,
    });
  }

  static handleValidationErrors(errors: Record<string, string[]>): void {
    const errorMessages = Object.entries(errors)
      .map(([field, messages]) => `${field}: ${messages.join(', ')}`)
      .join('\n');

    toast({
      title: "Validation Error",
      description: errorMessages,
      variant: "destructive",
    });
  }

  static handleSuccess(message: string): void {
    toast({
      title: "Success",
      description: message,
    });
  }

  static handleWarning(message: string): void {
    toast({
      title: "Warning",
      description: message,
      variant: "default",
    });
  }
}

export const errorHandler = ErrorHandler;