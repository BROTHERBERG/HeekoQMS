import { apiRequest } from "./queryClient";

export { apiRequest };

// Helper function for handling form submissions
export async function submitForm<T>(
  method: "POST" | "PUT" | "PATCH",
  url: string,
  data: T
) {
  return await apiRequest(method, url, data);
}

// Helper function for deleting resources
export async function deleteResource(url: string) {
  return await apiRequest("DELETE", url);
}

// Helper function for file uploads
export async function uploadFile(file: File, uploadUrl: string) {
  const formData = new FormData();
  formData.append("file", file);
  
  const response = await fetch(uploadUrl, {
    method: "PUT",
    body: formData,
  });
  
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.statusText}`);
  }
  
  return response;
}

// Helper function to format dates
export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString();
}

// Helper function to format datetime
export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString();
}
